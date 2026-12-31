-- CreateTable
CREATE TABLE "Pattern" (
    "id" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "reference" TEXT,
    "state" "DesignState" NOT NULL DEFAULT 'GENERANDO',
    "error" TEXT,
    "title" TEXT,
    "data" JSONB,
    "previous" JSONB,
    "options" JSONB NOT NULL,
    "tips" TEXT[],
    "notes" TEXT NOT NULL DEFAULT '',
    "image" TEXT,
    "imageKey" TEXT,
    "askedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pattern_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Pattern_createdAt_idx" ON "Pattern"("createdAt");
