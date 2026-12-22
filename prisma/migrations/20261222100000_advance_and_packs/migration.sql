-- AlterTable
ALTER TABLE `LandingPage` ADD COLUMN `advanceMode` VARCHAR(191) NOT NULL DEFAULT 'DEFAULT';

-- AlterTable
ALTER TABLE `Order` ADD COLUMN `advanceDue` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `advanceMethod` VARCHAR(191) NULL,
    ADD COLUMN `advancePaid` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `advanceTrx` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `Product` ADD COLUMN `packages` JSON NULL;

-- CreateIndex
CREATE INDEX `Order_advanceTrx_idx` ON `Order`(`advanceTrx`);

-- কাস্টমারের মোট অর্ডার/টাকায় আগে ক্যান্সেল-রিটার্ন হওয়া অর্ডারও গোনা হতো — ঠিক করা
UPDATE `Customer` c SET
    c.`ordersCount` = (SELECT COUNT(*) FROM `Order` o WHERE o.`customerId` = c.`id` AND o.`status` NOT IN ('CANCELLED', 'RETURNED')),
    c.`totalSpent` = (SELECT COALESCE(SUM(o.`total`), 0) FROM `Order` o WHERE o.`customerId` = c.`id` AND o.`status` NOT IN ('CANCELLED', 'RETURNED'));

-- অনলাইনে পুরো পরিশোধ হওয়া অর্ডার: আগে পাওয়া টাকা = পরিশোধিত টাকা
UPDATE `Order` SET `advancePaid` = COALESCE(`paidAmount`, `total`) WHERE `paymentStatus` = 'PAID';
