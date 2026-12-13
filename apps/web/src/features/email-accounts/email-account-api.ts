import type {
  CompleteOAuthRequest,
  ConnectSmtpRequest,
  EmailAccountItem,
  StartOAuthResponse,
  TestEmailAccountResponse,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export const emailAccountApi = {
  listAccounts: () => apiFetch<EmailAccountItem[]>('email-accounts'),

  startOAuth: (provider: 'GMAIL' | 'MICROSOFT') =>
    apiFetch<StartOAuthResponse>(
      `email-accounts/oauth/${provider.toLowerCase()}/start`,
      { method: 'POST' },
    ),

  completeOAuth: (
    provider: 'GMAIL' | 'MICROSOFT',
    input: CompleteOAuthRequest,
  ) =>
    apiFetch<EmailAccountItem>(
      `email-accounts/oauth/${provider.toLowerCase()}/callback`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    ),

  connectSmtp: (input: ConnectSmtpRequest) =>
    apiFetch<EmailAccountItem>('email-accounts/smtp', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  testConnection: (accountId: string) =>
    apiFetch<TestEmailAccountResponse>(`email-accounts/${accountId}/test`, {
      method: 'POST',
    }),

  disconnectAccount: (accountId: string) =>
    apiFetch<EmailAccountItem>(`email-accounts/${accountId}/disconnect`, {
      method: 'POST',
    }),

  deleteAccount: (accountId: string) =>
    apiFetch<{ message: string }>(`email-accounts/${accountId}`, {
      method: 'DELETE',
    }),
};
