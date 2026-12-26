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

export function getRequestOrigin(request: Request): string {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = request.headers.get("host");

  const protocol =
    forwardedProto?.split(",")[0].trim() ||
    new URL(request.url).protocol.replace(":", "");
  const hostname =
    forwardedHost?.split(",")[0].trim() || host || new URL(request.url).host;

  try {
    return new URL(`${protocol}://${hostname}`).origin;
  } catch {
    return new URL(request.url).origin;
  }
}

function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function authError(status: number, code: string, message: string) {
  return Response.json(
    { success: false, error: { code, message } },
    { status },
  );
}

export function unauthorizedResponse() {
  return authError(401, "UNAUTHORIZED", "Silakan login untuk melanjutkan");
}

export async function createLoginSession(userId: bigint) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + sessionLifetimeMs);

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
      where: { token_hash: hashSessionToken(token) },
    });
  }

  cookieStore.delete(sessionCookieName);
}

export async function requireAuthenticatedUser(
  request?: Request,
): Promise<AuthResult> {
  if (request) {
    const origin = request.headers.get("origin");

    if (origin) {
      try {
        if (new URL(origin).origin !== getRequestOrigin(request)) {
          return {
            response: authError(
              403,
              "INVALID_ORIGIN",
              "Permintaan lintas origin tidak diizinkan",
            ),
          };
        }
      } catch {
        return {
          response: authError(403, "INVALID_ORIGIN", "Origin tidak valid"),
        };
      }
    }
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;

  if (!token || !sessionTokenPattern.test(token)) {
    return { response: unauthorizedResponse() };
  }

  try {
    const session = await prisma.user_sessions.findUnique({
      where: { token_hash: hashSessionToken(token) },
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

    if (session.expires_at <= new Date() || !session.users.is_active) {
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