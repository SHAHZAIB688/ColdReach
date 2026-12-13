-- AlterEnum
ALTER TYPE "LeadVerificationStatus" ADD VALUE 'PENDING';

-- CreateTable
CREATE TABLE "EmailVerificationResult" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "status" "LeadVerificationStatus" NOT NULL,
    "provider" TEXT NOT NULL,
    "syntaxValid" BOOLEAN NOT NULL,
    "domainValid" BOOLEAN NOT NULL,
    "dnsValid" BOOLEAN NOT NULL,
    "mxFound" BOOLEAN NOT NULL,
    "isDisposable" BOOLEAN NOT NULL DEFAULT false,
    "isRoleBased" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "checkedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailVerificationResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmailVerificationResult_workspaceId_leadId_checkedAt_idx" ON "EmailVerificationResult"("workspaceId", "leadId", "checkedAt");

-- CreateIndex
CREATE INDEX "EmailVerificationResult_workspaceId_status_checkedAt_idx" ON "EmailVerificationResult"("workspaceId", "status", "checkedAt");

-- AddForeignKey
ALTER TABLE "EmailVerificationResult" ADD CONSTRAINT "EmailVerificationResult_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailVerificationResult" ADD CONSTRAINT "EmailVerificationResult_leadId_workspaceId_fkey" FOREIGN KEY ("leadId", "workspaceId") REFERENCES "Lead"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;
