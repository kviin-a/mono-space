
import { prisma } from "@/lib/prisma";
import { createLoginSession } from "@/lib/auth";
import { getRequestOrigin } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import {
  isLoginBlocked,
  recordFailedLogin,
  clearLoginFailures,
} from "@/lib/login-rate-limit";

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

function hasSameOrigin(request: Request) {
  const origin = request.headers.get("origin");

  if (!origin) {
    return false;
  }

  try {
    return (
      new URL(origin).origin ===
      getRequestOrigin(request)
    );
  } catch {
    return false;
  }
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

  if (formSubmission && !hasSameOrigin(request)) {
    return Response.json(
      {
        success: false,
        error: {
          code: "INVALID_ORIGIN",
          message: "Permintaan lintas origin tidak diizinkan",
        },
      },
      { status: 403 },
    );
  }

  let body: unknown;

  if (formSubmission) {
    try {
      body = Object.fromEntries((await request.formData()).entries());
    } catch {
      return errorResponse(
        request,
        400,
        "VALIDATION_ERROR",
        "Body form tidak valid",
      );
    }
  } else {
    try {
      body = await request.json();
    } catch {
      return errorResponse(
        request,
        400,
        "INVALID_JSON",
        "Body harus berupa JSON valid",
      );
    }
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
