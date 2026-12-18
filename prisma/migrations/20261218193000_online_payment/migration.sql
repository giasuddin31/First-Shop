-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
ADD COLUMN     "paymentTxnId" TEXT,
ADD COLUMN     "paymentRef" TEXT,
ADD COLUMN     "paymentVia" TEXT,
ADD COLUMN     "paidAmount" INTEGER,
ADD COLUMN     "paidAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "Order_paymentTxnId_key" ON "Order"("paymentTxnId");
