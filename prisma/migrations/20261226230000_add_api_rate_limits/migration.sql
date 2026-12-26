CREATE TABLE `api_rate_limits` (
    `subject_hash` CHAR(64) NOT NULL,
    `request_count` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `window_started_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_api_rate_limits_window`(`window_started_at`),
    PRIMARY KEY (`subject_hash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
