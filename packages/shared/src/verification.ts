import type { LeadVerificationStatus } from './lead.js';

export interface EmailVerificationResultItem {
  id: string;
  workspaceId: string;
  leadId: string;
  email: string;
  status: LeadVerificationStatus;
  provider: string;
  syntaxValid: boolean;
  domainValid: boolean;
  dnsValid: boolean;
  mxFound: boolean;
  isDisposable: boolean;
  isRoleBased: boolean;
  reason: string | null;
  checkedAt: string;
}

export interface BulkVerifyLeadsRequest {
  leadIds: string[];
  reverify?: boolean;
}

export interface BulkVerifyLeadsResponse {
  queuedCount: number;
  skippedCount: number;
  leadIds: string[];
}

export interface VerificationUsageSummary {
  totalVerifiedAllTime: number;
  totalVerifiedLast30Days: number;
  countsByStatus: Record<LeadVerificationStatus, number>;
  disclaimer: string;
}
