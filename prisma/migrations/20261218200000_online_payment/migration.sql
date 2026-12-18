-- AlterTable
ALTER TABLE `Order` ADD COLUMN `paidAmount` INTEGER NULL,
    ADD COLUMN `paidAt` DATETIME(3) NULL,
    ADD COLUMN `paymentRef` VARCHAR(191) NULL,
    ADD COLUMN `paymentStatus` VARCHAR(191) NOT NULL DEFAULT 'UNPAID',
    ADD COLUMN `paymentTxnId` VARCHAR(191) NULL,
    ADD COLUMN `paymentVia` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Order_paymentTxnId_key` ON `Order`(`paymentTxnId`);

