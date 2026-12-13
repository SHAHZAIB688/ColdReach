import type { AnalyticsDateRange } from './analytics.js';
import type { PlanDefinition, PlanId, SubscriptionStatus } from './billing.js';
import type { CampaignStatus } from './campaign.js';
import type { EmailAccountStatus, EmailProvider } from './email-account.js';
import type { WorkspaceRole } from './workspace.js';

export interface AdminPlatformStats {
  totalUsers: number;
  suspendedUsers: number;
  newUsers30d: number;
  totalWorkspaces: number;
  suspendedWorkspaces: number;
  newWorkspaces30d: number;
  activeSubscriptions: number;
  totalCampaigns: number;
  activeCampaigns: number;
  totalLeads: number;
  emailsSent30d: number;
  verifications30d: number;
  /** Monthly recurring revenue in the smallest currency unit (cents). */
  mrrCents: number;
  revenueCurrency: string;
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

export interface AdminUserMembership {
  workspaceId: string;
  workspaceName: string;
  role: WorkspaceRole;
}

export interface AdminUserDetail extends AdminUserItem {
  memberships: AdminUserMembership[];
  activeSessions: number;
  lastSessionAt: string | null;
}

export interface AdminUserListFilters {
  search?: string | undefined;
  role?: 'admin' | 'user' | undefined;
  status?: 'active' | 'suspended' | undefined;
}

export interface AdminWorkspaceItem {
  id: string;
  name: string;
  slug: string;
  ownerEmail: string | null;
  ownerName: string | null;
  isSuspended: boolean;
  memberCount: number;
  leadCount: number;
  campaignCount: number;
  emailAccountCount: number;
  planId: PlanId;
  subscriptionStatus: SubscriptionStatus;
  createdAt: string;
}

export interface AdminWorkspaceListFilters {
  search?: string | undefined;
  status?: 'active' | 'suspended' | undefined;
  planId?: PlanId | undefined;
}

export interface AdminWorkspaceMember {
  userId: string;
  name: string | null;
  email: string;
  role: WorkspaceRole;
  joinedAt: string;
}

export interface AdminWorkspaceDetail extends AdminWorkspaceItem {
  members: AdminWorkspaceMember[];
}

export interface AdminCampaignItem {
  id: string;
  name: string;
  workspaceId: string;
  workspaceName: string;
  ownerEmail: string | null;
  status: CampaignStatus;
  emailAccountAddress: string | null;
  leadListName: string | null;
  enrolledLeads: number;
  sentCount: number;
  failedCount: number;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface AdminCampaignListFilters {
  search?: string | undefined;
  status?: CampaignStatus | undefined;
}

export interface AdminEmailAccountItem {
  id: string;
  workspaceId: string;
  workspaceName: string;
  provider: EmailProvider;
  emailAddress: string;
  displayName: string | null;
  status: EmailAccountStatus;
  isPaused: boolean;
  lastCheckedAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  dailySendLimit: number;
  hourlySendLimit: number;
  campaignCount: number;
  createdAt: string;
}

export interface AdminEmailAccountListFilters {
  search?: string | undefined;
  status?: EmailAccountStatus | undefined;
  provider?: EmailProvider | undefined;
}

export interface AdminPlanItem extends PlanDefinition {
  subscriberCount: number;
  mrrCents: number;
}

export interface AdminSubscriptionItem {
  id: string;
  workspaceId: string;
  workspaceName: string;
  provider: string;
  planId: PlanId;
  status: SubscriptionStatus;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
}

export interface AdminSubscriptionListFilters {
  search?: string | undefined;
  status?: SubscriptionStatus | undefined;
  planId?: PlanId | undefined;
}

export interface AdminPaymentItem {
  id: string;
  workspaceId: string;
  workspaceName: string;
  provider: string;
  providerInvoiceId: string;
  amountCents: number;
  currency: string;
  status: string;
  hostedInvoiceUrl: string | null;
  issuedAt: string;
}

export interface AdminRevenueByPlan {
  planId: PlanId;
  subscriberCount: number;
  monthlyCents: number;
}

export interface AdminRevenueMonth {
  month: string;
  amountCents: number;
  invoiceCount: number;
}

export interface AdminRevenueOverview {
  mrrCents: number;
  arrCents: number;
  activeSubscriptions: number;
  paidSubscriptions: number;
  currency: string;
  byPlan: AdminRevenueByPlan[];
  monthly: AdminRevenueMonth[];
}

export interface AdminTrendPoint {
  date: string;
  count: number;
}

export interface AdminEmailActivityPoint {
  date: string;
  sent: number;
  failed: number;
}

export interface AdminCampaignActivityRow {
  campaignId: string;
  name: string;
  status: CampaignStatus;
  workspaceName: string;
  sent: number;
  createdAt: string;
}

export interface AdminSubscriptionDistribution {
  planId: PlanId;
  count: number;
}

export interface AdminAnalyticsResponse {
  range: AnalyticsDateRange;
  fromIso: string;
  toIso: string;
  userRegistrations: AdminTrendPoint[];
  workspaceGrowth: AdminTrendPoint[];
  emailActivity: AdminEmailActivityPoint[];
  campaignActivity: AdminCampaignActivityRow[];
  subscriptionDistribution: AdminSubscriptionDistribution[];
  revenueTrend: AdminRevenueMonth[];
}

export type AdminSystemLogKind = 'billing-webhook' | 'email-failure';

export interface AdminSystemLogItem {
  id: string;
  kind: AdminSystemLogKind;
  provider: string | null;
  scope: string;
  message: string;
  workspaceId: string | null;
  workspaceName: string | null;
  occurredAt: string;
}

export interface AdminAuditLogItem {
  id: string;
  actorUserId: string | null;
  actorEmail: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  targetLabel: string | null;
  workspaceName: string | null;
  result: string;
  occurredAt: string;
}

export interface AdminPlatformSettings {
  registrationEnabled: boolean;
  emailVerificationRequired: boolean;
  maintenanceMode: boolean;
  defaultPlanId: PlanId;
  maxWorkspacesPerUser: number;
  supportEmail: string;
  updatedAt: string | null;
  updatedByEmail: string | null;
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

export interface UpdateAdminPlatformSettingsRequest {
  registrationEnabled?: boolean | undefined;
  emailVerificationRequired?: boolean | undefined;
  maintenanceMode?: boolean | undefined;
  defaultPlanId?: PlanId | undefined;
  maxWorkspacesPerUser?: number | undefined;
  supportEmail?: string | undefined;
}
