import { prisma } from "@/lib/prisma";
import { createLoginSession } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";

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
  if (origin) {
    try {
      if (new URL(origin).origin === new URL(request.url).origin) {
        return true;
      }
    } catch {
      // Fall through to the browser's fetch metadata check.
    }
  }

  return request.headers.get("sec-fetch-site") === "same-origin";
}

function errorResponse(
  request: Request,
  status: number,
  code: string,
  message: string,
) {
  if (isFormSubmission(request)) {
    return Response.redirect(
      new URL(`/login?error=${encodeURIComponent(code)}`, request.url),
      303,
    );
  }

  return Response.json(
    { success: false, error: { code, message } },
    { status },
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
    Object.keys(body).some((key) => !["email", "password"].includes(key))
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

  try {
    const email = body.email.trim().toLowerCase();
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
    const passwordMatches = await verifyPassword(
      body.password,
      user?.password_hash ?? dummyPasswordHash,
    );

    if (!user || !user.is_active || !passwordMatches) {
      return errorResponse(
        request,
        401,
        "INVALID_CREDENTIALS",
        "Email atau password salah",
      );
    }

    await createLoginSession(user.id);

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
