import type { ApiErrorResponse, ApiSuccess } from '@coldreach/shared';

import { env } from '@/config/env';

export class ApiError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
  }
}

export function getApiUrl(path: string): URL {
  const normalizedPath = path.replace(/^\/+/, '');
  return new URL(normalizedPath, `${env.NEXT_PUBLIC_API_URL.replace(/\/+$/, '')}/`);
}

export async function apiFetch<TData>(
  path: string,
  options: RequestInit & { workspaceId?: string } = {},
): Promise<TData> {
  const { workspaceId, headers, body, ...rest } = options;
  const url = getApiUrl(path);

  const requestHeaders = new Headers(headers);
  if (body !== undefined && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }
  if (workspaceId) {
    requestHeaders.set('X-Workspace-Id', workspaceId);
  }

  const response = await fetch(url.toString(), {
    ...rest,
    ...(body !== undefined ? { body } : {}),
    headers: requestHeaders,
    credentials: 'include',
  });

  const payload = (await response.json().catch(() => null)) as
    | ApiSuccess<TData>
    | ApiErrorResponse
    | null;

  if (!response.ok) {
    const errorPayload = payload as ApiErrorResponse | null;
    const message =
      errorPayload?.message ?? `Request failed with status ${response.status}.`;
    throw new ApiError(message, response.status);
  }

  if (!payload || !('data' in payload)) {
    throw new ApiError('Unexpected API response format.', response.status);
  }

  return payload.data;
}
