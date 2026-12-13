import type {
  CreateLeadListRequest,
  CreateLeadRequest,
  CsvImportPreviewResponse,
  CsvImportSummary,
  LeadColumnMappingTarget,
  LeadItem,
  LeadListItem,
  LeadSortField,
  LeadStatus,
  LeadVerificationStatus,
  PaginatedResponse,
  SortOrder,
  UpdateLeadListRequest,
  UpdateLeadRequest,
} from '@coldreach/shared';

import { apiFetch, ApiError, getApiUrl } from '@/lib/api-client';

export interface ListLeadsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: LeadStatus | '';
  verificationStatus?: LeadVerificationStatus | '';
  country?: string;
  tag?: string;
  listId?: string;
  sortBy?: LeadSortField;
  sortOrder?: SortOrder;
}

function buildLeadsQueryString(params: ListLeadsParams): string {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.search) qs.set('search', params.search);
  if (params.status) qs.set('status', params.status);
  if (params.verificationStatus) qs.set('verificationStatus', params.verificationStatus);
  if (params.country) qs.set('country', params.country);
  if (params.tag) qs.set('tag', params.tag);
  if (params.listId) qs.set('listId', params.listId);
  if (params.sortBy) qs.set('sortBy', params.sortBy);
  if (params.sortOrder) qs.set('sortOrder', params.sortOrder);
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const leadApi = {
  listLeads: async (
    params: ListLeadsParams,
  ): Promise<PaginatedResponse<LeadItem>> => {
    const url = getApiUrl(`leads${buildLeadsQueryString(params)}`);
    const response = await fetch(url.toString(), { credentials: 'include' });
    const payload = (await response.json().catch(() => null)) as
      | PaginatedResponse<LeadItem>
      | { message?: string }
      | null;
    if (!response.ok || !payload || !('meta' in payload)) {
      throw new ApiError(
        (payload as { message?: string } | null)?.message ?? 'Failed to load leads.',
        response.status,
      );
    }
    return payload;
  },

  getLead: (leadId: string) => apiFetch<LeadItem>(`leads/${leadId}`),

  createLead: (input: CreateLeadRequest) =>
    apiFetch<LeadItem>('leads', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateLead: (leadId: string, input: UpdateLeadRequest) =>
    apiFetch<LeadItem>(`leads/${leadId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  deleteLead: (leadId: string) =>
    apiFetch<{ message: string }>(`leads/${leadId}`, {
      method: 'DELETE',
    }),

  previewCsv: (csvContent: string) =>
    apiFetch<CsvImportPreviewResponse>('leads/import/preview', {
      method: 'POST',
      body: JSON.stringify({ csvContent }),
    }),

  importCsv: (input: {
    csvContent: string;
    mapping: Record<string, LeadColumnMappingTarget>;
    listId?: string;
  }) =>
    apiFetch<CsvImportSummary>('leads/import/commit', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getExportUrl: (params: ListLeadsParams): string =>
    getApiUrl(`leads/export${buildLeadsQueryString(params)}`).toString(),

  listLeadLists: () => apiFetch<LeadListItem[]>('lead-lists'),

  createLeadList: (input: CreateLeadListRequest) =>
    apiFetch<LeadListItem>('lead-lists', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateLeadList: (listId: string, input: UpdateLeadListRequest) =>
    apiFetch<LeadListItem>(`lead-lists/${listId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  deleteLeadList: (listId: string) =>
    apiFetch<{ message: string }>(`lead-lists/${listId}`, {
      method: 'DELETE',
    }),

  addLeadsToList: (listId: string, leadIds: string[]) =>
    apiFetch<{ addedCount: number }>(`lead-lists/${listId}/members`, {
      method: 'POST',
      body: JSON.stringify({ leadIds }),
    }),

  removeLeadsFromList: (listId: string, leadIds: string[]) =>
    apiFetch<{ removedCount: number }>(`lead-lists/${listId}/members`, {
      method: 'DELETE',
      body: JSON.stringify({ leadIds }),
    }),
};
