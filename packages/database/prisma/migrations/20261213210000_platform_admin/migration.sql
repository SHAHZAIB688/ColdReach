-- AlterTable: allow platform-level (super admin) audit entries without a workspace
ALTER TABLE "AuditLog" ALTER COLUMN "workspaceId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "PlatformSetting" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "registrationEnabled" BOOLEAN NOT NULL DEFAULT true,
    "emailVerificationRequired" BOOLEAN NOT NULL DEFAULT true,
    "maintenanceMode" BOOLEAN NOT NULL DEFAULT false,
    "defaultPlanId" TEXT NOT NULL DEFAULT 'free',
    "maxWorkspacesPerUser" INTEGER NOT NULL DEFAULT 5,
    "supportEmail" TEXT NOT NULL DEFAULT 'support@coldreach.app',
    "updatedByUserId" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("id")
);
