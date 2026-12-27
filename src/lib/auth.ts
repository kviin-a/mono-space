
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import type { users_role } from "@prisma/client";

const sessionCookieName = "mono_space_session";
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;
const sessionTokenPattern = /^[a-f\d]{64}$/i;

export type AuthenticatedUser = {
  id: bigint;
  name: string;
  email: string;
  role: users_role;
};

export type AuthResult =
  | { user: AuthenticatedUser }
  | { response: Response };

function authError(status: number, code: string, message: string) {
  return Response.json(
    { success: false, error: { code, message } },
    { status },
  );
}

export function unauthorizedResponse() {
  return authError(
    401,
    "UNAUTHORIZED",
    "Silakan login untuk melanjutkan",
  );
}

function getConfiguredOrigin(): string | null {
  const configuredOrigin = process.env.APP_ORIGIN?.trim();

  if (!configuredOrigin) {
    return null;
  }

  try {
    const url = new URL(configuredOrigin);

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return null;
    }

    if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
      return null;
    }

    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Validasi Origin untuk semua request yang mengubah data.
 * APP_ORIGIN merupakan sumber konfigurasi utama.
 */
export function validateRequestOrigin(request: Request): Response | null {
  const expectedOrigin = getConfiguredOrigin();

  if (!expectedOrigin) {
    console.error("APP_ORIGIN is missing or invalid.");

    return authError(
      500,
      "ORIGIN_CONFIGURATION_ERROR",
      "Konfigurasi keamanan server belum benar",
    );
  }

  const fetchSite = request.headers.get("sec-fetch-site");

  if (fetchSite?.toLowerCase() === "cross-site") {
    return authError(
      403,
      "INVALID_ORIGIN",
      "Permintaan lintas origin tidak diizinkan",
    );
  }

  const origin = request.headers.get("origin");

  if (origin !== null) {
    try {
      if (new URL(origin).origin !== expectedOrigin) {
        return authError(
          403,
          "INVALID_ORIGIN",
          "Permintaan lintas origin tidak diizinkan",
        );
      }

      return null;
    } catch {
      return authError(
        403,
        "INVALID_ORIGIN",
        "Origin tidak valid",
      );
    }
  }

  // Jika Origin tidak tersedia, gunakan Referer sebagai fallback.
  const referer = request.headers.get("referer");

  if (referer) {
    try {
      if (new URL(referer).origin !== expectedOrigin) {
        return authError(
          403,
          "INVALID_ORIGIN",
          "Permintaan lintas origin tidak diizinkan",
        );
      }

      return null;
    } catch {
      return authError(
        403,
        "INVALID_ORIGIN",
        "Referer tidak valid",
      );
    }
  }

  return authError(
    403,
    "MISSING_ORIGIN",
    "Origin atau Referer wajib tersedia",
  );
}

function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createLoginSession(userId: bigint) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + sessionLifetimeMs);

  await prisma.user_sessions.deleteMany({
    where: {
      user_id: userId,
      expires_at: {
        lte: new Date(),
      },
    },
  });

  await prisma.user_sessions.create({
    data: {
      user_id: userId,
      token_hash: hashSessionToken(token),
      expires_at: expiresAt,
    },
  });

  const cookieStore = await cookies();

  cookieStore.set(sessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroyLoginSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;

  if (token && sessionTokenPattern.test(token)) {
    await prisma.user_sessions.deleteMany({
      where: {
        token_hash: hashSessionToken(token),
      },
    });
  }

  cookieStore.delete(sessionCookieName);
}

export async function requireAuthenticatedUser(
  request?: Request,
): Promise<AuthResult> {
  // Jika request diberikan, validasi Origin terlebih dahulu.
  if (request) {
    const originError = validateRequestOrigin(request);

    if (originError) {
      return { response: originError };
    }
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;

  if (!token || !sessionTokenPattern.test(token)) {
    return { response: unauthorizedResponse() };
  }

  try {
    const session = await prisma.user_sessions.findUnique({
      where: {
        token_hash: hashSessionToken(token),
      },
      select: {
        id: true,
        expires_at: true,
        users: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            is_active: true,
          },
        },
      },
    });

    if (!session) {
      return { response: unauthorizedResponse() };
    }

    if (
      session.expires_at <= new Date() ||
      !session.users.is_active
    ) {
      await prisma.user_sessions.deleteMany({
        where: { id: session.id },
      });

      return { response: unauthorizedResponse() };
    }

    return {
      user: {
        id: session.users.id,
        name: session.users.name,
        email: session.users.email,
        role: session.users.role,
      },
    };
  } catch (error) {
    console.error("Session authentication failed:", error);

    return {
      response: authError(
        500,
        "AUTHENTICATION_ERROR",
        "Gagal memverifikasi sesi login",
      ),
    };
  }
}
