import type { AnalyticsDashboardResponse, AnalyticsDateRange } from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export const analyticsApi = {
  getDashboard: (workspaceId: string, range: AnalyticsDateRange) =>
    apiFetch<AnalyticsDashboardResponse>(
      `workspaces/${workspaceId}/analytics?range=${range}`,
    ),
};
