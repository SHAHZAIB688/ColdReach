-- CreateEnum
CREATE TYPE "LeadVerificationStatus" AS ENUM ('UNVERIFIED', 'VALID', 'INVALID', 'RISKY', 'UNKNOWN');

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "country" TEXT,
ADD COLUMN     "linkedinUrl" TEXT,
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "verificationStatus" "LeadVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
ADD COLUMN     "website" TEXT;

-- CreateIndex
CREATE INDEX "Lead_workspaceId_verificationStatus_idx" ON "Lead"("workspaceId", "verificationStatus");

-- CreateIndex
CREATE INDEX "Lead_workspaceId_country_idx" ON "Lead"("workspaceId", "country");
