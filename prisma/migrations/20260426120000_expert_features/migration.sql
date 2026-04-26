-- AlterTable
ALTER TABLE `User` ADD COLUMN `accountStatus` ENUM('ACTIVE', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE';

-- CreateTable OperatorShift (before TransactionMirror FK)
CREATE TABLE `OperatorShift` (
    `id` VARCHAR(191) NOT NULL,
    `operatorId` VARCHAR(191) NOT NULL,
    `plazaId` VARCHAR(191) NULL,
    `status` ENUM('OPEN', 'CLOSED') NOT NULL DEFAULT 'OPEN',
    `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `endedAt` DATETIME(3) NULL,

    INDEX `OperatorShift_operatorId_idx`(`operatorId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable OperatorPlaza
CREATE TABLE `OperatorPlaza` (
    `id` VARCHAR(191) NOT NULL,
    `operatorId` VARCHAR(191) NOT NULL,
    `plazaId` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `OperatorPlaza_operatorId_plazaId_key`(`operatorId`, `plazaId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable BlocklistEntry
CREATE TABLE `BlocklistEntry` (
    `id` VARCHAR(191) NOT NULL,
    `kind` ENUM('TAG', 'CNIC') NOT NULL,
    `value` VARCHAR(191) NOT NULL,
    `reason` TEXT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `BlocklistEntry_kind_value_active_idx`(`kind`, `value`, `active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable AuditLog
CREATE TABLE `AuditLog` (
    `id` VARCHAR(191) NOT NULL,
    `actorId` VARCHAR(191) NULL,
    `action` VARCHAR(191) NOT NULL,
    `resource` VARCHAR(191) NOT NULL,
    `details` JSON NULL,
    `ip` VARCHAR(191) NULL,
    `userAgent` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditLog_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable Session
CREATE TABLE `Session` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `refreshLookup` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `revokedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Session_refreshLookup_key`(`refreshLookup`),
    INDEX `Session_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable TransactionMirror
ALTER TABLE `TransactionMirror` ADD COLUMN `shiftId` VARCHAR(191) NULL,
    ADD COLUMN `idempotencyKey` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `TransactionMirror_idempotencyKey_key` ON `TransactionMirror`(`idempotencyKey`);

-- ForeignKeys
ALTER TABLE `OperatorShift` ADD CONSTRAINT `OperatorShift_operatorId_fkey` FOREIGN KEY (`operatorId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `OperatorShift` ADD CONSTRAINT `OperatorShift_plazaId_fkey` FOREIGN KEY (`plazaId`) REFERENCES `Plaza`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `OperatorPlaza` ADD CONSTRAINT `OperatorPlaza_operatorId_fkey` FOREIGN KEY (`operatorId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `OperatorPlaza` ADD CONSTRAINT `OperatorPlaza_plazaId_fkey` FOREIGN KEY (`plazaId`) REFERENCES `Plaza`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `BlocklistEntry` ADD CONSTRAINT `BlocklistEntry_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_actorId_fkey` FOREIGN KEY (`actorId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `Session` ADD CONSTRAINT `Session_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `TransactionMirror` ADD CONSTRAINT `TransactionMirror_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `OperatorShift`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
