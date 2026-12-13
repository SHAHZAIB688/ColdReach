import type {
  CompleteOAuthRequest,
  ConnectSmtpRequest,
  EmailAccountItem,
  StartOAuthResponse,
  TestEmailAccountResponse,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export const emailAccountApi = {
  listAccounts: (workspaceId: string) =>
    apiFetch<EmailAccountItem[]>(`workspaces/${workspaceId}/email-accounts`),

  startOAuth: (workspaceId: string, provider: 'GMAIL' | 'MICROSOFT') =>
    apiFetch<StartOAuthResponse>(
      `workspaces/${workspaceId}/email-accounts/oauth/${provider.toLowerCase()}/start`,
      { method: 'POST' },
    ),

  completeOAuth: (
    workspaceId: string,
    provider: 'GMAIL' | 'MICROSOFT',
    input: CompleteOAuthRequest,
  ) =>
    apiFetch<EmailAccountItem>(
      `workspaces/${workspaceId}/email-accounts/oauth/${provider.toLowerCase()}/callback`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    ),

  connectSmtp: (workspaceId: string, input: ConnectSmtpRequest) =>
    apiFetch<EmailAccountItem>(`workspaces/${workspaceId}/email-accounts/smtp`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  testConnection: (workspaceId: string, accountId: string) =>
    apiFetch<TestEmailAccountResponse>(
      `workspaces/${workspaceId}/email-accounts/${accountId}/test`,
      { method: 'POST' },
    ),

  disconnectAccount: (workspaceId: string, accountId: string) =>
    apiFetch<EmailAccountItem>(
      `workspaces/${workspaceId}/email-accounts/${accountId}/disconnect`,
      { method: 'POST' },
    ),

  deleteAccount: (workspaceId: string, accountId: string) =>
    apiFetch<{ message: string }>(
      `workspaces/${workspaceId}/email-accounts/${accountId}`,
      { method: 'DELETE' },
    ),
};
