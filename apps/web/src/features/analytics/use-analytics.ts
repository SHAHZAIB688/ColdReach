'use client';

import { useQuery } from '@tanstack/react-query';
import type { AnalyticsDateRange } from '@coldreach/shared';

import { analyticsApi } from './analytics-api';

export function useAnalyticsDashboard(range: AnalyticsDateRange) {
  return useQuery({
    queryKey: ['analytics', range],
    queryFn: () => analyticsApi.getDashboard(range),
  });
}
