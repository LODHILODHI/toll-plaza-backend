-- AlterTable
ALTER TABLE `User` ADD COLUMN `tagId` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `User_tagId_key` ON `User`(`tagId`);
