import type {
  AdminAnalyticsResponse,
  AdminAuditLogItem,
  AdminCampaignItem,
  AdminCampaignListFilters,
  AdminEmailAccountItem,
  AdminEmailAccountListFilters,
  AdminPaymentItem,
  AdminPlanItem,
  AdminPlatformSettings,
  AdminPlatformStats,
  AdminRevenueOverview,
  AdminSubscriptionItem,
  AdminSubscriptionListFilters,
  AdminSystemLogItem,
  AdminUserDetail,
  AdminUserItem,
  AdminUserListFilters,
  AdminWorkspaceDetail,
  AdminWorkspaceItem,
  AdminWorkspaceListFilters,
  AnalyticsDateRange,
  UpdateAdminPlatformSettingsRequest,
  UpdateAdminUserRequest,
  UpdateAdminWorkspaceRequest,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

function toQuery(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, value);
    }
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export const adminApi = {
  getStats: () => apiFetch<AdminPlatformStats>('admin/overview'),

  getAnalytics: (range: AnalyticsDateRange) =>
    apiFetch<AdminAnalyticsResponse>(`admin/analytics${toQuery({ range })}`),

  listUsers: (filters: AdminUserListFilters = {}) =>
    apiFetch<AdminUserItem[]>(
      `admin/users${toQuery({
        search: filters.search,
        role: filters.role,
        status: filters.status,
      })}`,
    ),
  getUserDetail: (userId: string) =>
    apiFetch<AdminUserDetail>(`admin/users/${userId}`),
  updateUser: (userId: string, input: UpdateAdminUserRequest) =>
    apiFetch<AdminUserItem>(`admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  listWorkspaces: (filters: AdminWorkspaceListFilters = {}) =>
    apiFetch<AdminWorkspaceItem[]>(
      `admin/workspaces${toQuery({
        search: filters.search,
        status: filters.status,
        planId: filters.planId,
      })}`,
    ),
  getWorkspaceDetail: (workspaceId: string) =>
    apiFetch<AdminWorkspaceDetail>(`admin/workspaces/${workspaceId}`),
  updateWorkspace: (workspaceId: string, input: UpdateAdminWorkspaceRequest) =>
    apiFetch<AdminWorkspaceItem>(`admin/workspaces/${workspaceId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  listCampaigns: (filters: AdminCampaignListFilters = {}) =>
    apiFetch<AdminCampaignItem[]>(
      `admin/campaigns${toQuery({
        search: filters.search,
        status: filters.status,
      })}`,
    ),

  listEmailAccounts: (filters: AdminEmailAccountListFilters = {}) =>
    apiFetch<AdminEmailAccountItem[]>(
      `admin/email-accounts${toQuery({
        search: filters.search,
        status: filters.status,
        provider: filters.provider,
      })}`,
    ),

  listPlans: () => apiFetch<AdminPlanItem[]>('admin/plans'),

  listSubscriptions: (filters: AdminSubscriptionListFilters = {}) =>
    apiFetch<AdminSubscriptionItem[]>(
      `admin/subscriptions${toQuery({
        search: filters.search,
        status: filters.status,
        planId: filters.planId,
      })}`,
    ),

  listPayments: (search?: string) =>
    apiFetch<AdminPaymentItem[]>(`admin/payments${toQuery({ search })}`),

  getRevenue: () => apiFetch<AdminRevenueOverview>('admin/revenue'),

  listSystemLogs: () => apiFetch<AdminSystemLogItem[]>('admin/system-logs'),

  listAuditLogs: () => apiFetch<AdminAuditLogItem[]>('admin/audit-logs'),

  getSettings: () => apiFetch<AdminPlatformSettings>('admin/settings'),
  updateSettings: (input: UpdateAdminPlatformSettingsRequest) =>
    apiFetch<AdminPlatformSettings>('admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
};
