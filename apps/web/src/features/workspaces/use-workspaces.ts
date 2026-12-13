'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateWorkspaceRequest,
  InviteMemberRequest,
  UpdateMemberRoleRequest,
  UpdateWorkspaceRequest,
} from '@coldreach/shared';

import { AUTH_SESSION_QUERY_KEY } from '@/features/auth/use-auth';
import { workspaceApi } from './workspace-api';

export function useCreateWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkspaceRequest) => workspaceApi.createWorkspace(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['workspaces'] });
    },
  });
}

export function useSwitchWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (workspaceId: string) => workspaceApi.switchWorkspace(workspaceId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['workspaces'] });
    },
  });
}

export function useWorkspaceDetail(workspaceId: string | null) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'detail'],
    queryFn: () => workspaceApi.getWorkspaceDetail(workspaceId!),
    enabled: Boolean(workspaceId),
  });
}

export function useUpdateWorkspace(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateWorkspaceRequest) =>
      workspaceApi.updateWorkspace(workspaceId!, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId] });
    },
  });
}

export function useWorkspaceMembers(workspaceId: string | null) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'members'],
    queryFn: () => workspaceApi.listMembers(workspaceId!),
    enabled: Boolean(workspaceId),
  });
}

export function useUpdateMemberRole(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, input }: { memberId: string; input: UpdateMemberRoleRequest }) =>
      workspaceApi.updateMemberRole(workspaceId!, memberId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'members'],
      });
    },
  });
}

export function useRemoveMember(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) => workspaceApi.removeMember(workspaceId!, memberId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'members'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'detail'],
      });
    },
  });
}

export function useWorkspaceInvitations(workspaceId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'invitations'],
    queryFn: () => workspaceApi.listWorkspaceInvitations(workspaceId!),
    enabled: Boolean(workspaceId) && enabled,
  });
}

export function useInviteMember(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: InviteMemberRequest) =>
      workspaceApi.inviteMember(workspaceId!, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'invitations'],
      });
    },
  });
}

export function useRevokeInvitation(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) =>
      workspaceApi.revokeInvitation(workspaceId!, invitationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'invitations'],
      });
    },
  });
}

export function usePendingInvitations(enabled = true) {
  return useQuery({
    queryKey: ['invitations', 'pending'],
    queryFn: () => workspaceApi.listPendingInvitations(),
    enabled,
  });
}

export function useAcceptInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) => workspaceApi.acceptInvitation(invitationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['invitations', 'pending'] });
    },
  });
}

export function useRejectInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) => workspaceApi.rejectInvitation(invitationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['invitations', 'pending'] });
    },
  });
}
