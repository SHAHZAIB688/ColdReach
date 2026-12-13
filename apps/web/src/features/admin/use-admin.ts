'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  UpdateAdminUserRequest,
  UpdateAdminWorkspaceRequest,
} from '@coldreach/shared';

import { adminApi } from './admin-api';

export function useAdminStats(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => adminApi.getStats(),
    enabled,
  });
}

export function useAdminUsers(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => adminApi.listUsers(),
    enabled,
  });
}

export function useUpdateAdminUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      userId,
      input,
    }: {
      userId: string;
      input: UpdateAdminUserRequest;
    }) => adminApi.updateUser(userId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });
}

export function useAdminWorkspaces(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'workspaces'],
    queryFn: () => adminApi.listWorkspaces(),
    enabled,
  });
}

export function useUpdateAdminWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      workspaceId,
      input,
    }: {
      workspaceId: string;
      input: UpdateAdminWorkspaceRequest;
    }) => adminApi.updateWorkspace(workspaceId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'workspaces'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });
}

export function useAdminAuditLogs(enabled = true) {
  return useQuery({
    queryKey: ['admin', 'audit-logs'],
    queryFn: () => adminApi.listAuditLogs(),
    enabled,
  });
}
