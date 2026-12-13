'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DiscoveryResultsQuery } from '@coldreach/shared';

import {
  getDiscoveryJob,
  listDiscoveryResults,
  listSavedCountries,
  startDiscovery,
  updateDiscoveryReview,
  updateSavedCountry,
} from './discovery-api';

export function useSavedCountries() {
  return useQuery({
    queryKey: ['discovery', 'saved-countries'],
    queryFn: listSavedCountries,
  });
}

export function useUpdateSavedCountry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateSavedCountry,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['discovery', 'saved-countries'],
      });
    },
  });
}

export function useStartDiscovery() {
  return useMutation({ mutationFn: startDiscovery });
}

export function useDiscoveryJob(jobId: string | null) {
  return useQuery({
    queryKey: ['discovery', 'jobs', jobId],
    queryFn: () => {
      if (!jobId) throw new Error('A discovery job id is required.');
      return getDiscoveryJob(jobId);
    },
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'PENDING' || status === 'PROCESSING' ? 2000 : false;
    },
  });
}

export function useDiscoveryResults(query: DiscoveryResultsQuery, polling: boolean) {
  return useQuery({
    queryKey: ['discovery', 'results', query],
    queryFn: () => listDiscoveryResults(query),
    refetchInterval: polling ? 3000 : false,
  });
}

export function useUpdateDiscoveryReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      resultId,
      reviewStatus,
    }: {
      resultId: string;
      reviewStatus: 'NEW' | 'REVIEWED' | 'IGNORED';
    }) => updateDiscoveryReview(resultId, reviewStatus),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['discovery', 'results'] });
    },
  });
}
