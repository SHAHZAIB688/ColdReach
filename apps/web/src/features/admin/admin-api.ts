import type {
  AdminAuditLogItem,
  AdminPlatformStats,
  AdminUserItem,
  AdminWorkspaceItem,
  UpdateAdminUserRequest,
  UpdateAdminWorkspaceRequest,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export const adminApi = {
  getStats: () => apiFetch<AdminPlatformStats>('admin/overview'),
  listUsers: () => apiFetch<AdminUserItem[]>('admin/users'),
  updateUser: (userId: string, input: UpdateAdminUserRequest) =>
    apiFetch<AdminUserItem>(`admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  listWorkspaces: () => apiFetch<AdminWorkspaceItem[]>('admin/workspaces'),
  updateWorkspace: (workspaceId: string, input: UpdateAdminWorkspaceRequest) =>
    apiFetch<AdminWorkspaceItem>(`admin/workspaces/${workspaceId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  listAuditLogs: () => apiFetch<AdminAuditLogItem[]>('admin/audit-logs'),
};
