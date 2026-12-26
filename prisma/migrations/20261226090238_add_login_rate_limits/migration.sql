-- CreateTable
CREATE TABLE `login_rate_limits` (
    `email_hash` CHAR(64) NOT NULL,
    `failed_attempts` INTEGER NOT NULL DEFAULT 0,
    `window_started_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `locked_until` DATETIME(0) NULL,
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_login_rate_limits_locked`(`locked_until`),
    PRIMARY KEY (`email_hash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
