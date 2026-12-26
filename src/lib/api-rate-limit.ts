import { createHash, randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";

const hourInMilliseconds = 60 * 60 * 1000;

export function hashRateLimitSubject(scope: string, subject: string) {
  return createHash("sha256")
    .update(`${scope}\0${subject}`)
    .digest("hex");
}

export async function consumeApiRateLimit(
  scope: string,
  subject: string,
  limit: number,
  windowSeconds: number,
) {
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    !Number.isSafeInteger(windowSeconds) ||
    windowSeconds < 1
  ) {
    throw new RangeError("Rate limit values must be positive integers");
  }

  if (randomInt(100) === 0) {
    await prisma.$executeRaw`
      DELETE FROM api_rate_limits
      WHERE window_started_at < ${
        new Date(Date.now() - hourInMilliseconds * 24)
      }
      LIMIT 500
    `;
  }

  const subjectHash = hashRateLimitSubject(scope, subject);
  const now = new Date();
  const windowMilliseconds = windowSeconds * 1000;

  return prisma.$transaction(async (database) => {
    await database.$executeRaw`
      INSERT INTO api_rate_limits (
        subject_hash,
        request_count,
        window_started_at,
        updated_at
      )
      VALUES (${subjectHash}, 0, NOW(), NOW())
      ON DUPLICATE KEY UPDATE subject_hash = VALUES(subject_hash)
    `;

    const rows = await database.$queryRaw<
      { request_count: number; window_started_at: Date }[]
    >`
      SELECT request_count, window_started_at
      FROM api_rate_limits
      WHERE subject_hash = ${subjectHash}
      FOR UPDATE
    `;
    const current = rows[0];

    if (!current) {
      throw new Error("Rate limit record could not be loaded");
    }

    const elapsed = now.getTime() - current.window_started_at.getTime();
    if (elapsed >= windowMilliseconds || elapsed < 0) {
      await database.api_rate_limits.update({
        where: { subject_hash: subjectHash },
        data: {
          request_count: 1,
          window_started_at: now,
          updated_at: now,
        },
      });
      return { allowed: true, retryAfter: 0 };
    }

    if (current.request_count >= limit) {
      return {
        allowed: false,
        retryAfter: Math.max(
          1,
          Math.ceil((windowMilliseconds - elapsed) / 1000),
        ),
      };
    }

    await database.api_rate_limits.update({
      where: { subject_hash: subjectHash },
      data: {
        request_count: { increment: 1 },
        updated_at: now,
      },
    });

    return { allowed: true, retryAfter: 0 };
  });
}

export function rateLimitResponse(
  retryAfter: number,
  code: string,
  message: string,
) {
  return Response.json(
    { success: false, error: { code, message } },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}

export function getClientIp(request: Request) {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",")
    .map((address) => address.trim())
    .filter(Boolean);

  return forwarded?.at(-1) ?? "unknown";
}
