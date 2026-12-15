-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "consignmentId" TEXT,
ADD COLUMN     "courierStatus" TEXT,
ADD COLUMN     "courierSyncedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "FraudCheck" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FraudCheck_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FraudCheck_phone_provider_createdAt_idx" ON "FraudCheck"("phone", "provider", "createdAt");

-- CreateIndex
CREATE INDEX "Order_consignmentId_idx" ON "Order"("consignmentId");
