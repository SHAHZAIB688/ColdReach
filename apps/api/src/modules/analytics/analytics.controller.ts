import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { AnalyticsDashboardResponse, AnalyticsDateRange, ApiSuccess } from '@coldreach/shared';
import { z } from 'zod';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import {
  CurrentMembership,
  type WorkspaceMembershipContext,
} from '../workspaces/workspace.decorators.js';
import {
  WorkspaceMemberGuard,
  WorkspaceRolesGuard,
} from '../workspaces/workspace.guards.js';
import { AnalyticsService } from './analytics.service.js';

export const analyticsQuerySchema = z.object({
  range: z.enum(['7D', '30D', '90D']).default('7D'),
});

@Controller('workspaces/:workspaceId/analytics')
@UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get()
  async getDashboard(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Query(new ZodValidationPipe(analyticsQuerySchema))
    query: { range: AnalyticsDateRange },
  ): Promise<ApiSuccess<AnalyticsDashboardResponse>> {
    const data = await this.analyticsService.getDashboard(
      membership.workspaceId,
      query.range,
    );
    return { data };
  }
}
