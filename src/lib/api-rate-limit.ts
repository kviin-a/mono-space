import { createHash, randomInt, timingSafeEqual as compareTimingSafe } from "node:crypto";
import { isIP } from "node:net";
import { prisma } from "@/lib/prisma";

const API_RATE_LIMIT_MAX_WINDOW_SECONDS = 15 * 60;
const API_RATE_LIMIT_CLEANUP_LIMIT = 500;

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
    try {
      await prisma.$executeRaw`
        DELETE FROM api_rate_limits
        WHERE window_started_at <
          DATE_SUB(NOW(), INTERVAL ${API_RATE_LIMIT_MAX_WINDOW_SECONDS} SECOND)
        LIMIT ${API_RATE_LIMIT_CLEANUP_LIMIT}
      `;
    } catch (error) {
      console.error("API rate-limit cleanup failed:", error);
    }
  }

  const subjectHash = hashRateLimitSubject(scope, subject);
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
      { request_count: number; elapsed_seconds: number }[]
    >`
      SELECT
        request_count,
        TIMESTAMPDIFF(SECOND, window_started_at, NOW()) AS elapsed_seconds
      FROM api_rate_limits
      WHERE subject_hash = ${subjectHash}
      FOR UPDATE
    `;
    const current = rows[0];

    if (!current) {
      throw new Error("Rate limit record could not be loaded");
    }

    const elapsedMilliseconds = Math.max(
      0,
      Number(current.elapsed_seconds) * 1000,
    );
    if (elapsedMilliseconds >= windowMilliseconds) {
      await database.$executeRaw`
        UPDATE api_rate_limits
        SET request_count = 1,
            window_started_at = NOW(),
            updated_at = NOW()
        WHERE subject_hash = ${subjectHash}
      `;
      return { allowed: true, retryAfter: 0 };
    }

    if (current.request_count >= limit) {
      return {
        allowed: false,
        retryAfter: Math.max(
          1,
            Math.ceil((windowMilliseconds - elapsedMilliseconds) / 1000),
        ),
      };
    }

    await database.$executeRaw`
      UPDATE api_rate_limits
      SET request_count = request_count + 1,
          updated_at = NOW()
      WHERE subject_hash = ${subjectHash}
    `;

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

function normalizeIp(value: string | null): string | null {
  if (!value) return null;
  const normalized = value.trim();
  if (!normalized || normalized.length > 45) return null;
  return isIP(normalized) ? normalized : null;
}

export function getClientIp(request: Request): string {
  const trustedProxySecret = process.env.TRUSTED_PROXY_SHARED_SECRET?.trim();

  if (!trustedProxySecret) {
    return "unknown";
  }

  const suppliedSecret = request.headers
    .get("x-mono-space-proxy-secret")
    ?.trim();

  if (
    suppliedSecret?.length !== trustedProxySecret.length ||
    !suppliedSecret ||
    !timingSafeEqual(suppliedSecret, trustedProxySecret)
  ) {
    return "unknown";
  }

  const dedicatedIp = normalizeIp(
    request.headers.get("x-mono-space-client-ip"),
  );
  if (dedicatedIp) return dedicatedIp;

  const realIp = normalizeIp(request.headers.get("x-real-ip"));
  if (realIp) return realIp;

  const forwardedFor = request.headers.get("x-forwarded-for")?.trim();
  if (!forwardedFor || forwardedFor.length > 255) return "unknown";

  const addresses = forwardedFor
    .split(",")
    .map((address) => address.trim())
    .filter(Boolean);
  if (addresses.length !== 1) return "unknown";

  return normalizeIp(addresses[0]) ?? "unknown";
}

function timingSafeEqual(left: string, right: string) {
  const leftHash = createHash("sha256").update(left).digest();
  const rightHash = createHash("sha256").update(right).digest();
  return compareTimingSafe(leftHash, rightHash);
}
