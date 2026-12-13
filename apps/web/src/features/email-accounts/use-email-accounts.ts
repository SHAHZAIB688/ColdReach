'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CompleteOAuthRequest, ConnectSmtpRequest } from '@coldreach/shared';

import { emailAccountApi } from './email-account-api';

export function useEmailAccounts(workspaceId: string | null) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'email-accounts'],
    queryFn: () => emailAccountApi.listAccounts(workspaceId!),
    enabled: Boolean(workspaceId),
  });
}

export function useStartOAuth(workspaceId: string | null) {
  return useMutation({
    mutationFn: (provider: 'GMAIL' | 'MICROSOFT') =>
      emailAccountApi.startOAuth(workspaceId!, provider),
  });
}

export function useCompleteOAuth(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      provider,
      input,
    }: {
      provider: 'GMAIL' | 'MICROSOFT';
      input: CompleteOAuthRequest;
    }) => emailAccountApi.completeOAuth(workspaceId!, provider, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'email-accounts'],
      });
    },
  });
}

export function useConnectSmtp(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ConnectSmtpRequest) =>
      emailAccountApi.connectSmtp(workspaceId!, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'email-accounts'],
      });
    },
  });
}

export function useTestEmailAccount(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) =>
      emailAccountApi.testConnection(workspaceId!, accountId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'email-accounts'],
      });
    },
  });
}

export function useDisconnectEmailAccount(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) =>
      emailAccountApi.disconnectAccount(workspaceId!, accountId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'email-accounts'],
      });
    },
  });
}

export function useDeleteEmailAccount(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) =>
      emailAccountApi.deleteAccount(workspaceId!, accountId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'email-accounts'],
      });
    },
  });
}
