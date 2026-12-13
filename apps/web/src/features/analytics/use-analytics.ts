'use client';

import { useQuery } from '@tanstack/react-query';
import type { AnalyticsDateRange } from '@coldreach/shared';

import { analyticsApi } from './analytics-api';

export function useAnalyticsDashboard(
  workspaceId: string | null,
  range: AnalyticsDateRange,
) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'analytics', range],
    queryFn: () => analyticsApi.getDashboard(workspaceId!, range),
    enabled: Boolean(workspaceId),
  });
}
