-- Add human approval state to agent-generated purchase drafts
ALTER TABLE `purchases`
    MODIFY `status` ENUM('DRAFT', 'PENDING_APPROVAL', 'RECEIVED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    ADD COLUMN `reviewed_by` BIGINT UNSIGNED NULL,
    ADD COLUMN `reviewed_at` DATETIME(0) NULL,
    ADD INDEX `fk_purchases_reviewer`(`reviewed_by`);

-- AddForeignKey
ALTER TABLE `purchases` ADD CONSTRAINT `fk_purchases_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
