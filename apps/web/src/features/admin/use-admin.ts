'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminCampaignListFilters,
  AdminEmailAccountListFilters,
  AdminSubscriptionListFilters,
  AdminUserListFilters,
  AdminWorkspaceListFilters,
  AnalyticsDateRange,
  UpdateAdminPlatformSettingsRequest,
  UpdateAdminUserRequest,
  UpdateAdminWorkspaceRequest,
} from '@coldreach/shared';

import { adminApi } from './admin-api';

function useAdminInvalidateAll() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['admin'] });
  };
}

/* ---------------------------------- Overview --------------------------------- */

export function useAdminStats(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => adminApi.getStats(),
    enabled,
  });
}

export function useAdminAnalytics(range: AnalyticsDateRange = '30D', enabled = true) {
  return useQuery({
    queryKey: ['admin', 'analytics', range],
    queryFn: () => adminApi.getAnalytics(range),
    enabled,
  });
}

/* ----------------------------------- Users ---------------------------------- */

export function useAdminUsers(filters: AdminUserListFilters = {}, enabled = true) {
  return useQuery({
    queryKey: ['admin', 'users', filters],
    queryFn: () => adminApi.listUsers(filters),
    enabled,
  });
}

export function useAdminUserDetail(userId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['admin', 'users', 'detail', userId],
    queryFn: () => adminApi.getUserDetail(userId as string),
    enabled: enabled && Boolean(userId),
  });
}

export function useUpdateAdminUser() {
  const invalidateAll = useAdminInvalidateAll();
  return useMutation({
    mutationFn: ({
      userId,
      input,
    }: {
      userId: string;
      input: UpdateAdminUserRequest;
    }) => adminApi.updateUser(userId, input),
    onSuccess: invalidateAll,
  });
}

/* -------------------------------- Workspaces -------------------------------- */

export function useAdminWorkspaces(
  filters: AdminWorkspaceListFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: ['admin', 'workspaces', filters],
    queryFn: () => adminApi.listWorkspaces(filters),
    enabled,
  });
}

export function useAdminWorkspaceDetail(workspaceId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['admin', 'workspaces', 'detail', workspaceId],
    queryFn: () => adminApi.getWorkspaceDetail(workspaceId as string),
    enabled: enabled && Boolean(workspaceId),
  });
}

export function useUpdateAdminWorkspace() {
  const invalidateAll = useAdminInvalidateAll();
  return useMutation({
    mutationFn: ({
      workspaceId,
      input,
    }: {
      workspaceId: string;
      input: UpdateAdminWorkspaceRequest;
    }) => adminApi.updateWorkspace(workspaceId, input),
    onSuccess: invalidateAll,
  });
}

/* -------------------------------- Campaigns --------------------------------- */

export function useAdminCampaigns(
  filters: AdminCampaignListFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: ['admin', 'campaigns', filters],
    queryFn: () => adminApi.listCampaigns(filters),
    enabled,
  });
}

/* ------------------------------ Email accounts ------------------------------ */

export function useAdminEmailAccounts(
  filters: AdminEmailAccountListFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: ['admin', 'email-accounts', filters],
    queryFn: () => adminApi.listEmailAccounts(filters),
    enabled,
  });
}

/* -------------------------------- Monetization ------------------------------ */

export function useAdminPlans(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'plans'],
    queryFn: () => adminApi.listPlans(),
    enabled,
  });
}

export function useAdminSubscriptions(
  filters: AdminSubscriptionListFilters = {},
  enabled = true,
) {
  return useQuery({
    queryKey: ['admin', 'subscriptions', filters],
    queryFn: () => adminApi.listSubscriptions(filters),
    enabled,
  });
}

export function useAdminPayments(search = '', enabled = true) {
  return useQuery({
    queryKey: ['admin', 'payments', search],
    queryFn: () => adminApi.listPayments(search || undefined),
    enabled,
  });
}

export function useAdminRevenue(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'revenue'],
    queryFn: () => adminApi.getRevenue(),
    enabled,
  });
}

/* ---------------------------------- Platform -------------------------------- */

export function useAdminSystemLogs(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'system-logs'],
    queryFn: () => adminApi.listSystemLogs(),
    enabled,
  });
}

export function useAdminAuditLogs(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'audit-logs'],
    queryFn: () => adminApi.listAuditLogs(),
    enabled,
  });
}

/* ---------------------------------- Settings -------------------------------- */

export function useAdminSettings(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminApi.getSettings(),
    enabled,
  });
}

export function useUpdateAdminSettings() {
  const invalidateAll = useAdminInvalidateAll();
  return useMutation({
    mutationFn: (input: UpdateAdminPlatformSettingsRequest) =>
      adminApi.updateSettings(input),
    onSuccess: invalidateAll,
  });
}
