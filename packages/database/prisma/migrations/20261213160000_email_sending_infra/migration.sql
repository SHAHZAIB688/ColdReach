-- AlterEnum
ALTER TYPE "EmailEventType" ADD VALUE 'PROCESSING';
ALTER TYPE "EmailEventType" ADD VALUE 'ACCEPTED';

-- AlterTable
ALTER TABLE "EmailAccount" ADD COLUMN     "dailySendLimit" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "hourlySendLimit" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "isPaused" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sendingTimezone" TEXT NOT NULL DEFAULT 'UTC',
ADD COLUMN     "sendingWindowEnd" INTEGER NOT NULL DEFAULT 18,
ADD COLUMN     "sendingWindowStart" INTEGER NOT NULL DEFAULT 8;

-- AlterTable
ALTER TABLE "EmailJob" ADD COLUMN     "deadLetteredAt" TIMESTAMPTZ(3),
ADD COLUMN     "htmlBody" TEXT,
ADD COLUMN     "lastErrorMessage" TEXT,
ADD COLUMN     "subject" TEXT,
ADD COLUMN     "textBody" TEXT,
ADD COLUMN     "toEmail" TEXT,
ALTER COLUMN "campaignId" DROP NOT NULL,
ALTER COLUMN "campaignLeadId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "EmailJob_workspaceId_emailAccountId_status_processedAt_idx" ON "EmailJob"("workspaceId", "emailAccountId", "status", "processedAt");
