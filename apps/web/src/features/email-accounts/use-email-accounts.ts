'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CompleteOAuthRequest, ConnectSmtpRequest } from '@coldreach/shared';

import { emailAccountApi } from './email-account-api';

export function useEmailAccounts() {
  return useQuery({
    queryKey: ['email-accounts'],
    queryFn: () => emailAccountApi.listAccounts(),
  });
}

export function useStartOAuth() {
  return useMutation({
    mutationFn: (provider: 'GMAIL' | 'MICROSOFT') =>
      emailAccountApi.startOAuth(provider),
  });
}

export function useCompleteOAuth() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      provider,
      input,
    }: {
      provider: 'GMAIL' | 'MICROSOFT';
      input: CompleteOAuthRequest;
    }) => emailAccountApi.completeOAuth(provider, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['email-accounts'],
      });
    },
  });
}

export function useConnectSmtp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ConnectSmtpRequest) =>
      emailAccountApi.connectSmtp(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['email-accounts'],
      });
    },
  });
}

export function useTestEmailAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) =>
      emailAccountApi.testConnection(accountId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['email-accounts'],
      });
    },
  });
}

export function useDisconnectEmailAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) =>
      emailAccountApi.disconnectAccount(accountId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['email-accounts'],
      });
    },
  });
}

export function useDeleteEmailAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) =>
      emailAccountApi.deleteAccount(accountId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['email-accounts'],
      });
    },
  });
}
