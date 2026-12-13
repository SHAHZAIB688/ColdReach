export type LeadStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'REPLIED'
  | 'BOUNCED'
  | 'UNSUBSCRIBED';

export type LeadVerificationStatus =
  | 'UNVERIFIED'
  | 'PENDING'
  | 'VALID'
  | 'INVALID'
  | 'RISKY'
  | 'UNKNOWN';

export interface LeadListRef {
  id: string;
  name: string;
}

export interface LeadItem {
  id: string;
  workspaceId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  companyName: string | null;
  jobTitle: string | null;
  website: string | null;
  country: string | null;
  linkedinUrl: string | null;
  status: LeadStatus;
  verificationStatus: LeadVerificationStatus;
  tags: string[];
  customFields: Record<string, string | number | boolean | null> | null;
  lists: LeadListRef[];
  lastContactedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLeadRequest {
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  companyName?: string | null;
  jobTitle?: string | null;
  website?: string | null;
  country?: string | null;
  linkedinUrl?: string | null;
  status?: LeadStatus;
  verificationStatus?: LeadVerificationStatus;
  tags?: string[];
  customFields?: Record<string, string | number | boolean | null> | null;
  listIds?: string[];
}

export type UpdateLeadRequest = Partial<CreateLeadRequest>;

export type LeadSortField =
  | 'createdAt'
  | 'updatedAt'
  | 'email'
  | 'firstName'
  | 'lastName'
  | 'companyName'
  | 'status';

export type SortOrder = 'asc' | 'desc';

export interface LeadListItem {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  leadCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLeadListRequest {
  name: string;
  description?: string | null;
}

export type UpdateLeadListRequest = Partial<CreateLeadListRequest>;

export type LeadColumnMappingTarget =
  | 'email'
  | 'firstName'
  | 'lastName'
  | 'companyName'
  | 'jobTitle'
  | 'website'
  | 'country'
  | 'linkedinUrl'
  | 'tags'
  | 'status'
  | 'verificationStatus'
  | 'custom'
  | 'ignore';

export interface CsvImportRowError {
  rowNumber: number;
  email?: string;
  reason: string;
}

export interface CsvImportPreviewResponse {
  headers: string[];
  suggestedMapping: Record<string, LeadColumnMappingTarget>;
  sampleRows: Record<string, string>[];
  totalRows: number;
}

export interface CsvImportSummary {
  totalRows: number;
  importedCount: number;
  duplicateInFileCount: number;
  duplicateInWorkspaceCount: number;
  invalidCount: number;
  errors: CsvImportRowError[];
  duplicateEmails: string[];
}
