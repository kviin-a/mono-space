ALTER TABLE `transactions`
    ADD COLUMN `idempotency_key` VARCHAR(128) NULL,
    ADD COLUMN `request_fingerprint` CHAR(64) NULL,
    ADD UNIQUE INDEX `uq_transactions_creator_idempotency`(`created_by`, `idempotency_key`);
