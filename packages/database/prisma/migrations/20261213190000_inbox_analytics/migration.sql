-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "campaignId" TEXT,
ADD COLUMN     "isRead" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "repliedAt" TIMESTAMPTZ(3),
ADD COLUMN     "subject" TEXT;

-- CreateIndex
CREATE INDEX "Conversation_workspaceId_isRead_lastMessageAt_idx" ON "Conversation"("workspaceId", "isRead", "lastMessageAt");
