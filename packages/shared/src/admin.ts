import type { PlanId, SubscriptionStatus } from './billing.js';

export interface AdminPlatformStats {
  totalUsers: number;
  suspendedUsers: number;
  totalWorkspaces: number;
  suspendedWorkspaces: number;
  totalLeads: number;
  emailsSent30d: number;
  verifications30d: number;
  subscriptionsByPlan: Record<PlanId, number>;
}

export interface AdminUserItem {
  id: string;
  email: string;
  name: string | null;
  isPlatformAdmin: boolean;
  isSuspended: boolean;
  emailVerifiedAt: string | null;
  workspaceCount: number;
  createdAt: string;
}

export interface AdminWorkspaceItem {
  id: string;
  name: string;
  slug: string;
  isSuspended: boolean;
  memberCount: number;
  leadCount: number;
  planId: PlanId;
  subscriptionStatus: SubscriptionStatus;
  createdAt: string;
}

export interface AdminAuditLogItem {
  id: string;
  workspaceId: string;
  workspaceName: string;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  occurredAt: string;
}

export interface UpdateAdminUserRequest {
  isSuspended?: boolean | undefined;
  isPlatformAdmin?: boolean | undefined;
}

export interface UpdateAdminWorkspaceRequest {
  isSuspended?: boolean | undefined;
  planId?: PlanId | undefined;
  subscriptionStatus?: SubscriptionStatus | undefined;
}
