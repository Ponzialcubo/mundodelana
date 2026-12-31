-- CreateEnum
CREATE TYPE "DesignState" AS ENUM ('GENERANDO', 'LISTO', 'FALLO');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "designId" TEXT;

-- CreateTable
CREATE TABLE "Design" (
    "id" TEXT NOT NULL,
    "customerId" TEXT,
    "visitor" TEXT,
    "ipHash" TEXT,
    "prompt" TEXT NOT NULL,
    "parentId" TEXT,
    "state" "DesignState" NOT NULL DEFAULT 'GENERANDO',
    "error" TEXT,
    "title" TEXT,
    "data" JSONB,
    "image" TEXT,
    "saved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Design_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Design_customerId_createdAt_idx" ON "Design"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "Design_visitor_idx" ON "Design"("visitor");

-- CreateIndex
CREATE INDEX "Design_ipHash_createdAt_idx" ON "Design"("ipHash", "createdAt");

-- CreateIndex
CREATE INDEX "Design_createdAt_idx" ON "Design"("createdAt");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_designId_fkey" FOREIGN KEY ("designId") REFERENCES "Design"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Design" ADD CONSTRAINT "Design_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

