import type {
  BulkVerifyLeadsRequest,
  BulkVerifyLeadsResponse,
  EmailVerificationResultItem,
  VerificationUsageSummary,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export const verificationApi = {
  getUsage: () =>
    apiFetch<VerificationUsageSummary>('verification/usage'),

  getLeadHistory: (leadId: string) =>
    apiFetch<EmailVerificationResultItem[]>(
      `verification/leads/${leadId}/history`,
    ),

  verifyLead: (leadId: string) =>
    apiFetch<BulkVerifyLeadsResponse>(`verification/leads/${leadId}`, {
      method: 'POST',
    }),

  bulkVerify: (input: BulkVerifyLeadsRequest) =>
    apiFetch<BulkVerifyLeadsResponse>('verification/bulk', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
