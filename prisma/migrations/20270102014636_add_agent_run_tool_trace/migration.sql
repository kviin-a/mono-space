-- CreateTable
CREATE TABLE `agent_runs` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` BIGINT UNSIGNED NOT NULL,
    `conversation_id` BIGINT UNSIGNED NULL,
    `execution_type` ENUM('CHAT', 'ANALYZE', 'FAST_PATH') NOT NULL,
    `request_text` LONGTEXT NOT NULL,
    `status` ENUM('RUNNING', 'SUCCESS', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'RUNNING',
    `model_id` VARCHAR(100) NULL,
    `summary` LONGTEXT NULL,
    `error_code` VARCHAR(80) NULL,
    `error_message` TEXT NULL,
    `partial_success` BOOLEAN NOT NULL DEFAULT false,
    `created_recommendation` BOOLEAN NOT NULL DEFAULT false,
    `started_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `finished_at` TIMESTAMP(0) NULL,
    `duration_ms` INT UNSIGNED NULL,
    `heartbeat_at` TIMESTAMP(0) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_agent_runs_user_started`(`user_id`, `started_at`),
    INDEX `idx_agent_runs_status_started`(`status`, `started_at`),
    INDEX `idx_agent_runs_conversation_started`(`conversation_id`, `started_at`),
    INDEX `idx_agent_runs_execution_started`(`execution_type`, `started_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `agent_tool_traces` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `run_id` BIGINT UNSIGNED NOT NULL,
    `sequence` INT UNSIGNED NOT NULL,
    `tool_name` VARCHAR(80) NOT NULL,
    `input_safe` JSON NULL,
    `output_summary` TEXT NULL,
    `status` ENUM('RUNNING', 'SUCCESS', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'RUNNING',
    `error_code` VARCHAR(80) NULL,
    `error_message` TEXT NULL,
    `started_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `finished_at` TIMESTAMP(0) NULL,
    `duration_ms` INT UNSIGNED NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_agent_tool_traces_run_sequence`(`run_id`, `sequence`),
    INDEX `idx_agent_tool_traces_tool_started`(`tool_name`, `started_at`),
    INDEX `idx_agent_tool_traces_status_started`(`status`, `started_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `agent_task_plans` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `run_id` BIGINT UNSIGNED NOT NULL,
    `revision` INT UNSIGNED NOT NULL,
    `reason` TEXT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_agent_task_plans_run_revision`(`run_id`, `revision`),
    INDEX `idx_agent_task_plans_run_revision`(`run_id`, `revision`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `agent_task_plan_steps` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `plan_id` BIGINT UNSIGNED NOT NULL,
    `sequence` INT UNSIGNED NOT NULL,
    `step_text` VARCHAR(120) NOT NULL,
    `status` ENUM('PENDING', 'RUNNING', 'SUCCESS', 'FAILED', 'SKIPPED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `started_at` TIMESTAMP(0) NULL,
    `finished_at` TIMESTAMP(0) NULL,
    `duration_ms` INT UNSIGNED NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_agent_task_plan_steps_plan_sequence`(`plan_id`, `sequence`),
    INDEX `idx_agent_task_plan_steps_status_updated`(`status`, `updated_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable
ALTER TABLE `purchases`
    ADD COLUMN `agent_run_id` BIGINT UNSIGNED NULL,
    ADD INDEX `idx_purchases_agent_run`(`agent_run_id`);

-- AddForeignKey
ALTER TABLE `agent_runs`
    ADD CONSTRAINT `fk_agent_runs_user`
    FOREIGN KEY (`user_id`) REFERENCES `users`(`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agent_runs`
    ADD CONSTRAINT `fk_agent_runs_conversation`
    FOREIGN KEY (`conversation_id`) REFERENCES `ai_conversations`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agent_tool_traces`
    ADD CONSTRAINT `fk_agent_tool_traces_run`
    FOREIGN KEY (`run_id`) REFERENCES `agent_runs`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agent_task_plans`
    ADD CONSTRAINT `fk_agent_task_plans_run`
    FOREIGN KEY (`run_id`) REFERENCES `agent_runs`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `agent_task_plan_steps`
    ADD CONSTRAINT `fk_agent_task_plan_steps_plan`
    FOREIGN KEY (`plan_id`) REFERENCES `agent_task_plans`(`id`)
    ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchases`
    ADD CONSTRAINT `fk_purchases_agent_run`
    FOREIGN KEY (`agent_run_id`) REFERENCES `agent_runs`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
