import type {
  BulkVerifyLeadsRequest,
  BulkVerifyLeadsResponse,
  EmailVerificationResultItem,
  VerificationUsageSummary,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export const verificationApi = {
  getUsage: (workspaceId: string) =>
    apiFetch<VerificationUsageSummary>(`workspaces/${workspaceId}/verification/usage`),

  getLeadHistory: (workspaceId: string, leadId: string) =>
    apiFetch<EmailVerificationResultItem[]>(
      `workspaces/${workspaceId}/verification/leads/${leadId}/history`,
    ),

  verifyLead: (workspaceId: string, leadId: string) =>
    apiFetch<BulkVerifyLeadsResponse>(
      `workspaces/${workspaceId}/verification/leads/${leadId}`,
      { method: 'POST' },
    ),

  bulkVerify: (workspaceId: string, input: BulkVerifyLeadsRequest) =>
    apiFetch<BulkVerifyLeadsResponse>(`workspaces/${workspaceId}/verification/bulk`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
