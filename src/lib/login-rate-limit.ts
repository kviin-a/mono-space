
import { createHash } from "node:crypto";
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

  const record = await prisma.login_rate_limits.findUnique({
    where: { email_hash: emailHash },
    select: {
      locked_until: true,
    },
  });

  if (!record?.locked_until) {
    return {
      blocked: false,
      retryAfter: 0,
    };
  }

  const remainingMs = record.locked_until.getTime() - Date.now();

  if (remainingMs <= 0) {
    return {
      blocked: false,
      retryAfter: 0,
    };
  }

  return {
    blocked: true,
    retryAfter: Math.ceil(remainingMs / 1000),
  };
}

/**
 * Mencatat kegagalan login secara atomik.
 */
export async function recordFailedLogin(email: string) {
  const emailHash = hashEmail(email);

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

        WHEN failed_attempts >= ${MAX_FAILED_ATTEMPTS}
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
