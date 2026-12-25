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

function errorResponse(status: number, code: string, message: string) {
  return Response.json(
    { success: false, error: { code, message } },
    { status },
  );
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Body harus berupa JSON valid");
  }

  if (!isRecord(body) || Object.keys(body).some((key) => !["email", "password"].includes(key))) {
    return errorResponse(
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
        401,
        "INVALID_CREDENTIALS",
        "Email atau password salah",
      );
    }

    await createLoginSession(user.id);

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
      500,
      "INTERNAL_SERVER_ERROR",
      "Gagal memproses login",
    );
  }
}
