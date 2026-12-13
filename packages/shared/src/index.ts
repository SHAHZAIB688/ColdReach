export * from './admin.js';
export * from './analytics.js';
export * from './auth.js';
export * from './billing.js';
export * from './campaign.js';
export * from './email-account.js';
export * from './inbox.js';
export * from './lead.js';
export * from './sending.js';
export * from './verification.js';
export * from './workspace.js';

export interface ApiSuccess<TData> {
  data: TData;
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  error?: string;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedResponse<TItem> {
  data: TItem[];
  meta: PaginationMeta;
}

export interface HealthResponse {
  status: 'ok';
}
