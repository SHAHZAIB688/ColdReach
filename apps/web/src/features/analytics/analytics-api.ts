import type { AnalyticsDashboardResponse, AnalyticsDateRange } from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export const analyticsApi = {
  getDashboard: (range: AnalyticsDateRange) =>
    apiFetch<AnalyticsDashboardResponse>(`analytics?range=${range}`),
};
