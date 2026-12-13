import type {
  CountryInfo,
  DiscoveryJobItem,
  DiscoveryResultItem,
  DiscoveryResultsPage,
  DiscoveryResultsQuery,
  StartDiscoveryRequest,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export async function listSavedCountries(): Promise<CountryInfo[]> {
  return apiFetch<CountryInfo[]>('discovery/saved-countries');
}

export async function updateSavedCountry(input: {
  countryCode: string;
  saved: boolean;
}): Promise<CountryInfo[]> {
  return apiFetch<CountryInfo[]>('discovery/saved-countries', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function startDiscovery(
  input: StartDiscoveryRequest,
): Promise<DiscoveryJobItem> {
  return apiFetch<DiscoveryJobItem>('discovery/jobs', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function getDiscoveryJob(jobId: string): Promise<DiscoveryJobItem> {
  return apiFetch<DiscoveryJobItem>(`discovery/jobs/${encodeURIComponent(jobId)}`);
}

export async function listDiscoveryResults(
  query: DiscoveryResultsQuery,
): Promise<DiscoveryResultsPage> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  return apiFetch<DiscoveryResultsPage>(`discovery/results?${params.toString()}`);
}

export async function updateDiscoveryReview(
  resultId: string,
  reviewStatus: DiscoveryResultItem['reviewStatus'],
): Promise<DiscoveryResultItem> {
  return apiFetch<DiscoveryResultItem>(`discovery/results/${encodeURIComponent(resultId)}/review`, {
    method: 'PATCH',
    body: JSON.stringify({ reviewStatus }),
  });
}
