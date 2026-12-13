-- DropForeignKey
ALTER TABLE "Campaign" DROP CONSTRAINT "Campaign_emailAccountId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Campaign" DROP CONSTRAINT "Campaign_leadListId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Campaign" DROP CONSTRAINT "Campaign_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "CampaignLead" DROP CONSTRAINT "CampaignLead_campaignId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "CampaignLead" DROP CONSTRAINT "CampaignLead_leadId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "CampaignLead" DROP CONSTRAINT "CampaignLead_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Conversation" DROP CONSTRAINT "Conversation_emailAccountId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Conversation" DROP CONSTRAINT "Conversation_leadId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Conversation" DROP CONSTRAINT "Conversation_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "EmailAccount" DROP CONSTRAINT "EmailAccount_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "EmailEvent" DROP CONSTRAINT "EmailEvent_emailJobId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "EmailEvent" DROP CONSTRAINT "EmailEvent_emailMessageId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "EmailEvent" DROP CONSTRAINT "EmailEvent_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "EmailJob" DROP CONSTRAINT "EmailJob_campaignId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "EmailJob" DROP CONSTRAINT "EmailJob_campaignLeadId_workspaceId_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "EmailJob" DROP CONSTRAINT "EmailJob_emailAccountId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "EmailJob" DROP CONSTRAINT "EmailJob_sequenceStepId_workspaceId_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "EmailJob" DROP CONSTRAINT "EmailJob_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "EmailMessage" DROP CONSTRAINT "EmailMessage_conversationId_workspaceId_emailAccountId_fkey";

-- DropForeignKey
ALTER TABLE "EmailMessage" DROP CONSTRAINT "EmailMessage_emailAccountId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "EmailMessage" DROP CONSTRAINT "EmailMessage_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "EmailVerificationResult" DROP CONSTRAINT "EmailVerificationResult_leadId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "EmailVerificationResult" DROP CONSTRAINT "EmailVerificationResult_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Invitation" DROP CONSTRAINT "Invitation_invitedByMemberId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Invitation" DROP CONSTRAINT "Invitation_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Invoice" DROP CONSTRAINT "Invoice_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Lead" DROP CONSTRAINT "Lead_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "LeadList" DROP CONSTRAINT "LeadList_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "LeadListMember" DROP CONSTRAINT "LeadListMember_leadId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "LeadListMember" DROP CONSTRAINT "LeadListMember_leadListId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "LeadListMember" DROP CONSTRAINT "LeadListMember_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "OAuthState" DROP CONSTRAINT "OAuthState_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Sequence" DROP CONSTRAINT "Sequence_campaignId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Sequence" DROP CONSTRAINT "Sequence_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "SequenceStep" DROP CONSTRAINT "SequenceStep_sequenceId_workspaceId_campaignId_fkey";

-- DropForeignKey
ALTER TABLE "SequenceStep" DROP CONSTRAINT "SequenceStep_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Subscription" DROP CONSTRAINT "Subscription_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "Suppression" DROP CONSTRAINT "Suppression_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "UsageRecord" DROP CONSTRAINT "UsageRecord_workspaceId_fkey";

-- DropIndex
DROP INDEX "Campaign_id_workspaceId_key";

-- DropIndex
DROP INDEX "Campaign_workspaceId_scheduledAt_idx";

-- DropIndex
DROP INDEX "Campaign_workspaceId_status_createdAt_idx";

-- DropIndex
DROP INDEX "CampaignLead_id_workspaceId_campaignId_key";

-- DropIndex
DROP INDEX "CampaignLead_workspaceId_campaignId_leadId_key";

-- DropIndex
DROP INDEX "CampaignLead_workspaceId_campaignId_status_idx";

-- DropIndex
DROP INDEX "CampaignLead_workspaceId_leadId_idx";

-- DropIndex
DROP INDEX "Conversation_id_workspaceId_emailAccountId_key";

-- DropIndex
DROP INDEX "Conversation_workspaceId_emailAccountId_providerThreadId_key";

-- DropIndex
DROP INDEX "Conversation_workspaceId_isRead_lastMessageAt_idx";

-- DropIndex
DROP INDEX "Conversation_workspaceId_leadId_idx";

-- DropIndex
DROP INDEX "Conversation_workspaceId_status_lastMessageAt_idx";

-- DropIndex
DROP INDEX "EmailAccount_id_workspaceId_key";

-- DropIndex
DROP INDEX "EmailAccount_workspaceId_emailAddress_key";

-- DropIndex
DROP INDEX "EmailAccount_workspaceId_status_idx";

-- DropIndex
DROP INDEX "EmailEvent_workspaceId_emailJobId_occurredAt_idx";

-- DropIndex
DROP INDEX "EmailEvent_workspaceId_emailMessageId_idx";

-- DropIndex
DROP INDEX "EmailEvent_workspaceId_providerEventId_key";

-- DropIndex
DROP INDEX "EmailEvent_workspaceId_type_occurredAt_idx";

-- DropIndex
DROP INDEX "EmailJob_id_workspaceId_key";

-- DropIndex
DROP INDEX "EmailJob_workspaceId_campaignId_status_idx";

-- DropIndex
DROP INDEX "EmailJob_workspaceId_emailAccountId_status_processedAt_idx";

-- DropIndex
DROP INDEX "EmailJob_workspaceId_idempotencyKey_key";

-- DropIndex
DROP INDEX "EmailJob_workspaceId_status_scheduledAt_idx";

-- DropIndex
DROP INDEX "EmailMessage_id_workspaceId_key";

-- DropIndex
DROP INDEX "EmailMessage_workspaceId_conversationId_createdAt_idx";

-- DropIndex
DROP INDEX "EmailMessage_workspaceId_emailAccountId_providerMessageId_key";

-- DropIndex
DROP INDEX "EmailMessage_workspaceId_sentAt_idx";

-- DropIndex
DROP INDEX "EmailVerificationResult_workspaceId_leadId_checkedAt_idx";

-- DropIndex
DROP INDEX "EmailVerificationResult_workspaceId_status_checkedAt_idx";

-- DropIndex
DROP INDEX "Lead_id_workspaceId_key";

-- DropIndex
DROP INDEX "Lead_workspaceId_companyName_idx";

-- DropIndex
DROP INDEX "Lead_workspaceId_country_idx";

-- DropIndex
DROP INDEX "Lead_workspaceId_email_key";

-- DropIndex
DROP INDEX "Lead_workspaceId_status_createdAt_idx";

-- DropIndex
DROP INDEX "Lead_workspaceId_verificationStatus_idx";

-- DropIndex
DROP INDEX "LeadList_id_workspaceId_key";

-- DropIndex
DROP INDEX "LeadList_workspaceId_createdAt_idx";

-- DropIndex
DROP INDEX "LeadList_workspaceId_name_key";

-- DropIndex
DROP INDEX "LeadListMember_workspaceId_leadId_idx";

-- DropIndex
DROP INDEX "LeadListMember_workspaceId_leadListId_leadId_key";

-- DropIndex
DROP INDEX "OAuthState_workspaceId_provider_expiresAt_idx";

-- DropIndex
DROP INDEX "Sequence_campaignId_workspaceId_key";

-- DropIndex
DROP INDEX "Sequence_id_workspaceId_campaignId_key";

-- DropIndex
DROP INDEX "Sequence_workspaceId_status_idx";

-- DropIndex
DROP INDEX "SequenceStep_id_workspaceId_campaignId_key";

-- DropIndex
DROP INDEX "SequenceStep_workspaceId_campaignId_idx";

-- DropIndex
DROP INDEX "SequenceStep_workspaceId_sequenceId_position_key";

-- DropIndex
DROP INDEX "Suppression_workspaceId_email_key";

-- DropIndex
DROP INDEX "Suppression_workspaceId_reason_createdAt_idx";

-- DropIndex
DROP INDEX "UsageRecord_workspaceId_metric_occurredAt_idx";

-- DropIndex
DROP INDEX "UsageRecord_workspaceId_metric_sourceId_key";

-- DropIndex
DROP INDEX "WorkspaceMember_id_workspaceId_key";

-- DropIndex
DROP INDEX "WorkspaceMember_workspaceId_role_idx";

-- AlterTable
ALTER TABLE "Campaign" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "CampaignLead" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "Conversation" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "EmailAccount" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "EmailEvent" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "EmailJob" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "EmailMessage" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "EmailVerificationResult" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "Lead" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "LeadList" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "LeadListMember" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "OAuthState" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "PlatformSetting" DROP COLUMN "defaultPlanId",
DROP COLUMN "maxWorkspacesPerUser";

-- AlterTable
ALTER TABLE "Sequence" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "SequenceStep" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "Session" DROP COLUMN "activeWorkspaceId";

-- AlterTable
ALTER TABLE "Suppression" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "UsageRecord" DROP COLUMN "workspaceId";

-- AlterTable
ALTER TABLE "WorkspaceMember" DROP COLUMN "role";

-- DropTable
DROP TABLE "BillingWebhookEvent";

-- DropTable
DROP TABLE "Invitation";

-- DropTable
DROP TABLE "Invoice";

-- DropTable
DROP TABLE "Subscription";

-- DropEnum
DROP TYPE "InvitationStatus";

-- DropEnum
DROP TYPE "SubscriptionStatus";

-- DropEnum
DROP TYPE "WorkspaceRole";

-- CreateIndex
CREATE INDEX "Campaign_status_createdAt_idx" ON "Campaign"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Campaign_scheduledAt_idx" ON "Campaign"("scheduledAt");

-- CreateIndex
CREATE INDEX "CampaignLead_campaignId_status_idx" ON "CampaignLead"("campaignId", "status");

-- CreateIndex
CREATE INDEX "CampaignLead_leadId_idx" ON "CampaignLead"("leadId");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignLead_campaignId_leadId_key" ON "CampaignLead"("campaignId", "leadId");

-- CreateIndex
CREATE INDEX "Conversation_status_lastMessageAt_idx" ON "Conversation"("status", "lastMessageAt");

-- CreateIndex
CREATE INDEX "Conversation_isRead_lastMessageAt_idx" ON "Conversation"("isRead", "lastMessageAt");

-- CreateIndex
CREATE INDEX "Conversation_leadId_idx" ON "Conversation"("leadId");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_emailAccountId_providerThreadId_key" ON "Conversation"("emailAccountId", "providerThreadId");

-- CreateIndex
CREATE INDEX "EmailAccount_status_idx" ON "EmailAccount"("status");

-- CreateIndex
CREATE UNIQUE INDEX "EmailAccount_emailAddress_key" ON "EmailAccount"("emailAddress");

-- CreateIndex
CREATE INDEX "EmailEvent_type_occurredAt_idx" ON "EmailEvent"("type", "occurredAt");

-- CreateIndex
CREATE INDEX "EmailEvent_emailJobId_occurredAt_idx" ON "EmailEvent"("emailJobId", "occurredAt");

-- CreateIndex
CREATE INDEX "EmailEvent_emailMessageId_idx" ON "EmailEvent"("emailMessageId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailEvent_providerEventId_key" ON "EmailEvent"("providerEventId");

-- CreateIndex
CREATE INDEX "EmailJob_status_scheduledAt_idx" ON "EmailJob"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "EmailJob_campaignId_status_idx" ON "EmailJob"("campaignId", "status");

-- CreateIndex
CREATE INDEX "EmailJob_emailAccountId_status_processedAt_idx" ON "EmailJob"("emailAccountId", "status", "processedAt");

-- CreateIndex
CREATE UNIQUE INDEX "EmailJob_idempotencyKey_key" ON "EmailJob"("idempotencyKey");

-- CreateIndex
CREATE INDEX "EmailMessage_conversationId_createdAt_idx" ON "EmailMessage"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "EmailMessage_sentAt_idx" ON "EmailMessage"("sentAt");

-- CreateIndex
CREATE UNIQUE INDEX "EmailMessage_emailAccountId_providerMessageId_key" ON "EmailMessage"("emailAccountId", "providerMessageId");

-- CreateIndex
CREATE INDEX "EmailVerificationResult_leadId_checkedAt_idx" ON "EmailVerificationResult"("leadId", "checkedAt");

-- CreateIndex
CREATE INDEX "EmailVerificationResult_status_checkedAt_idx" ON "EmailVerificationResult"("status", "checkedAt");

-- CreateIndex
CREATE INDEX "Lead_status_createdAt_idx" ON "Lead"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Lead_verificationStatus_idx" ON "Lead"("verificationStatus");

-- CreateIndex
CREATE INDEX "Lead_country_idx" ON "Lead"("country");

-- CreateIndex
CREATE INDEX "Lead_companyName_idx" ON "Lead"("companyName");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_email_key" ON "Lead"("email");

-- CreateIndex
CREATE INDEX "LeadList_createdAt_idx" ON "LeadList"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "LeadList_name_key" ON "LeadList"("name");

-- CreateIndex
CREATE INDEX "LeadListMember_leadId_idx" ON "LeadListMember"("leadId");

-- CreateIndex
CREATE UNIQUE INDEX "LeadListMember_leadListId_leadId_key" ON "LeadListMember"("leadListId", "leadId");

-- CreateIndex
CREATE INDEX "OAuthState_provider_expiresAt_idx" ON "OAuthState"("provider", "expiresAt");

-- CreateIndex
CREATE INDEX "Sequence_status_idx" ON "Sequence"("status");

-- CreateIndex
CREATE INDEX "SequenceStep_campaignId_idx" ON "SequenceStep"("campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "SequenceStep_sequenceId_position_key" ON "SequenceStep"("sequenceId", "position");

-- CreateIndex
CREATE INDEX "Suppression_reason_createdAt_idx" ON "Suppression"("reason", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Suppression_email_key" ON "Suppression"("email");

-- CreateIndex
CREATE INDEX "UsageRecord_metric_occurredAt_idx" ON "UsageRecord"("metric", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "UsageRecord_metric_sourceId_key" ON "UsageRecord"("metric", "sourceId");

-- CreateIndex
CREATE INDEX "WorkspaceMember_workspaceId_idx" ON "WorkspaceMember"("workspaceId");

-- AddForeignKey
ALTER TABLE "LeadListMember" ADD CONSTRAINT "LeadListMember_leadListId_fkey" FOREIGN KEY ("leadListId") REFERENCES "LeadList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadListMember" ADD CONSTRAINT "LeadListMember_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_leadListId_fkey" FOREIGN KEY ("leadListId") REFERENCES "LeadList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_emailAccountId_fkey" FOREIGN KEY ("emailAccountId") REFERENCES "EmailAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sequence" ADD CONSTRAINT "Sequence_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SequenceStep" ADD CONSTRAINT "SequenceStep_sequenceId_fkey" FOREIGN KEY ("sequenceId") REFERENCES "Sequence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignLead" ADD CONSTRAINT "CampaignLead_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignLead" ADD CONSTRAINT "CampaignLead_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailJob" ADD CONSTRAINT "EmailJob_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailJob" ADD CONSTRAINT "EmailJob_campaignLeadId_fkey" FOREIGN KEY ("campaignLeadId") REFERENCES "CampaignLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailJob" ADD CONSTRAINT "EmailJob_emailAccountId_fkey" FOREIGN KEY ("emailAccountId") REFERENCES "EmailAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailJob" ADD CONSTRAINT "EmailJob_sequenceStepId_fkey" FOREIGN KEY ("sequenceStepId") REFERENCES "SequenceStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailEvent" ADD CONSTRAINT "EmailEvent_emailJobId_fkey" FOREIGN KEY ("emailJobId") REFERENCES "EmailJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailEvent" ADD CONSTRAINT "EmailEvent_emailMessageId_fkey" FOREIGN KEY ("emailMessageId") REFERENCES "EmailMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_emailAccountId_fkey" FOREIGN KEY ("emailAccountId") REFERENCES "EmailAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailMessage" ADD CONSTRAINT "EmailMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailMessage" ADD CONSTRAINT "EmailMessage_emailAccountId_fkey" FOREIGN KEY ("emailAccountId") REFERENCES "EmailAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailVerificationResult" ADD CONSTRAINT "EmailVerificationResult_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
