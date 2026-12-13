-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "dailyLimit" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "sendingDays" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5]::INTEGER[],
ADD COLUMN     "sendingTimezone" TEXT NOT NULL DEFAULT 'UTC',
ADD COLUMN     "sendingWindowEnd" INTEGER NOT NULL DEFAULT 18,
ADD COLUMN     "sendingWindowStart" INTEGER NOT NULL DEFAULT 8;

-- AlterTable
ALTER TABLE "SequenceStep" ADD COLUMN     "bodyHtml" TEXT,
ADD COLUMN     "enabled" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "CampaignLead" ADD COLUMN     "currentStepPosition" INTEGER NOT NULL DEFAULT 0;
