
import { createHash, randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";

const MAX_FAILED_ATTEMPTS = 5;
const WINDOW_MINUTES = 15;
const LOCK_MINUTES = 15;

function hashEmail(email: string): string {
  return createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex");
}

/**
 * Memeriksa apakah email sedang diblokir.
 */
export async function isLoginBlocked(email: string) {
  const emailHash = hashEmail(email);

  const rows = await prisma.$queryRaw<
    { locked_until: Date | null; remaining_seconds: number | null }[]
  >`
    SELECT
      locked_until,
      CASE
        WHEN locked_until IS NULL THEN NULL
        ELSE GREATEST(TIMESTAMPDIFF(SECOND, NOW(), locked_until), 0)
      END AS remaining_seconds
    FROM login_rate_limits
    WHERE email_hash = ${emailHash}
  `;
  const record = rows[0];

  if (!record?.locked_until || Number(record.remaining_seconds ?? 0) <= 0) {
    return {
      blocked: false,
      retryAfter: 0,
    };
  }

  return {
    blocked: true,
    retryAfter: Math.max(1, Number(record.remaining_seconds)),
  };
}

/**
 * Mencatat kegagalan login secara atomik.
 */
export async function recordFailedLogin(email: string) {
  const emailHash = hashEmail(email);

  if (randomInt(100) === 0) {
    try {
      await prisma.$executeRaw`
        DELETE FROM login_rate_limits
        WHERE window_started_at <
          DATE_SUB(NOW(), INTERVAL ${WINDOW_MINUTES} MINUTE)
          AND (locked_until IS NULL OR locked_until <= NOW())
        LIMIT 500
      `;
    } catch (error) {
      console.error("Login rate-limit cleanup failed:", error);
    }
  }

  await prisma.$executeRaw`
    INSERT INTO login_rate_limits (
      email_hash,
      failed_attempts,
      window_started_at,
      locked_until,
      updated_at
    )
    VALUES (
      ${emailHash},
      1,
      NOW(),
      NULL,
      NOW()
    )
    ON DUPLICATE KEY UPDATE

      failed_attempts = CASE
        WHEN locked_until IS NOT NULL
          AND locked_until <= NOW()
          THEN 1

        WHEN locked_until > NOW()
          THEN failed_attempts

        WHEN window_started_at <= DATE_SUB(
          NOW(), INTERVAL ${WINDOW_MINUTES} MINUTE
        )
          THEN 1

        ELSE failed_attempts + 1
      END,

      window_started_at = CASE
        WHEN locked_until IS NOT NULL
          AND locked_until <= NOW()
          THEN NOW()

        WHEN locked_until > NOW()
          THEN window_started_at

        WHEN window_started_at <= DATE_SUB(
          NOW(), INTERVAL ${WINDOW_MINUTES} MINUTE
        )
          THEN NOW()

        ELSE window_started_at
      END,

      locked_until = CASE
        WHEN locked_until > NOW()
          THEN locked_until

        WHEN (locked_until IS NOT NULL AND locked_until <= NOW())
          THEN NULL

        WHEN window_started_at <= DATE_SUB(
          NOW(), INTERVAL ${WINDOW_MINUTES} MINUTE
        )
          THEN NULL

        WHEN failed_attempts + 1 >= ${MAX_FAILED_ATTEMPTS}
          THEN DATE_ADD(
            NOW(), INTERVAL ${LOCK_MINUTES} MINUTE
          )

        ELSE NULL
      END,

      updated_at = NOW()
  `;

  return isLoginBlocked(email);
}

/**
 * Menghapus riwayat kegagalan setelah login berhasil.
 */
export async function clearLoginFailures(email: string) {
  const emailHash = hashEmail(email);

  await prisma.login_rate_limits.deleteMany({
    where: {
      email_hash: emailHash,
    },
  });
}
