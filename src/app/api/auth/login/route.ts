
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import {
  isLoginBlocked,
  recordFailedLogin,
  clearLoginFailures,
} from "@/lib/login-rate-limit";
import {
  createLoginSession,
  validateRequestOrigin,
} from "@/lib/auth";
import {
  consumeApiRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/api-rate-limit";
import { readBoundedJson } from "@/lib/request-json";

const dummyPasswordHash =
  "scrypt$32768$8$1$00000000000000000000000000000000$" +
  "0000000000000000000000000000000000000000000000000000000000000000" +
  "0000000000000000000000000000000000000000000000000000000000000000";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFormSubmission(request: Request) {
  return request.headers
    .get("content-type")
    ?.split(";", 1)[0]
    .trim()
    .toLowerCase() === "application/x-www-form-urlencoded";
}

function errorResponse(
  request: Request,
  status: number,
  code: string,
  message: string,
  retryAfter?: number,
) {
  const headers: HeadersInit = {};

  if (retryAfter !== undefined) {
    headers["Retry-After"] = String(retryAfter);
  }

  if (isFormSubmission(request)) {
    return Response.redirect(
      new URL(`/login?error=${encodeURIComponent(code)}`, request.url),
      303,
    );
  }

  return Response.json(
    { success: false, error: { code, message } },
    { status, headers },
  );
}

export async function POST(request: Request) {

const formSubmission = isFormSubmission(request);

const originError = validateRequestOrigin(request);

if (originError) {
  return originError;
}

  let body: unknown;

  if (formSubmission) {
    try {
      const contentLength = Number(request.headers.get("content-length") ?? "");
      if (Number.isSafeInteger(contentLength) && contentLength > 16_384) {
        return errorResponse(
          request,
          413,
          "REQUEST_TOO_LARGE",
          "Body login terlalu besar",
        );
      }
      const buffer = await request.arrayBuffer();
      if (buffer.byteLength > 16_384) {
        return errorResponse(
          request,
          413,
          "REQUEST_TOO_LARGE",
          "Body login terlalu besar",
        );
      }
      const form = await new Response(buffer, {
        headers: { "content-type": request.headers.get("content-type") ?? "application/x-www-form-urlencoded" },
      }).formData();
      body = Object.fromEntries(form.entries());
    } catch {
      return errorResponse(
        request,
        400,
        "VALIDATION_ERROR",
        "Body form tidak valid",
      );
    }
  } else {
    const bodyResult = await readBoundedJson(request, 16_384);
    if (bodyResult.type === "too_large") {
      return errorResponse(
        request,
        413,
        "REQUEST_TOO_LARGE",
        "Body login terlalu besar",
      );
    }
    if (bodyResult.type === "invalid_json") {
      return errorResponse(
        request,
        400,
        "INVALID_JSON",
        "Body harus berupa JSON valid",
      );
    }
    body = bodyResult.value;
  }

  if (
    !isRecord(body) ||
    Object.keys(body).some(
      (key) => !["email", "password"].includes(key),
    )
  ) {
    return errorResponse(
      request,
      400,
      "VALIDATION_ERROR",
      "Body harus berisi email dan password",
    );
  }

  if (
    typeof body.email !== "string" ||
    body.email.trim().length === 0 ||
    body.email.trim().length > 190 ||
    typeof body.password !== "string" ||
    body.password.length === 0 ||
    body.password.length > 1024
  ) {
    return errorResponse(
      request,
      400,
      "VALIDATION_ERROR",
      "Email atau password tidak valid",
    );
  }

  const email = body.email.trim().toLowerCase();

  try {
    const clientIp = getClientIp(request);
    if (clientIp !== "unknown") {
      let ipLimit: Awaited<ReturnType<typeof consumeApiRateLimit>>;
      try {
        ipLimit = await consumeApiRateLimit(
          "login-ip",
          clientIp,
          20,
          15 * 60,
        );
      } catch (error) {
        console.error("POST /api/auth/login IP rate limit failed:", error);
        return errorResponse(
          request,
          503,
          "RATE_LIMIT_UNAVAILABLE",
          "Pembatasan permintaan login tidak tersedia",
        );
      }

      if (!ipLimit.allowed) {
        return rateLimitResponse(
          ipLimit.retryAfter,
          "LOGIN_IP_RATE_LIMITED",
          "Terlalu banyak percobaan login dari jaringan ini",
        );
      }
    }

    // 1. Periksa apakah email sedang diblokir.
    const blockStatus = await isLoginBlocked(email);

    if (blockStatus.blocked) {
      return errorResponse(
        request,
        429,
        "LOGIN_RATE_LIMITED",
        "Terlalu banyak percobaan login. Coba lagi setelah 15 menit.",
        blockStatus.retryAfter,
      );
    }

    // 2. Cari akun.
    const user = await prisma.users.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        password_hash: true,
        is_active: true,
      },
    });

    // 3. Verifikasi password.
    const passwordMatches = await verifyPassword(
      body.password,
      user?.password_hash ?? dummyPasswordHash,
    );

    // 4. Catat login gagal.
    if (!user || !user.is_active || !passwordMatches) {
      const failure = await recordFailedLogin(email);

      if (failure.blocked) {
        return errorResponse(
          request,
          429,
          "LOGIN_RATE_LIMITED",
          "Terlalu banyak percobaan login. Akun dibatasi selama 15 menit.",
          failure.retryAfter,
        );
      }

      return errorResponse(
        request,
        401,
        "INVALID_CREDENTIALS",
        "Email atau password salah",
      );
    }

    // 5. Hapus riwayat kegagalan login.
    await clearLoginFailures(email);

    // 6. Buat session.
    await createLoginSession(user.id);

    // 7. Respons login berhasil.
    if (formSubmission) {
      return Response.redirect(new URL("/", request.url), 303);
    }

    return Response.json({
      success: true,
      data: {
        id: user.id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
      message: "Login berhasil",
    });
  } catch (error) {
    console.error("POST /api/auth/login failed:", error);

    return errorResponse(
      request,
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal memproses login",
    );
  }
}
