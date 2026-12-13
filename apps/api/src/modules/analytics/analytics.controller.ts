import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { AnalyticsDashboardResponse, AnalyticsDateRange, ApiSuccess } from '@coldreach/shared';
import { z } from 'zod';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { CurrentOwner, type OwnerContext } from '../owner/owner.decorators.js';
import { OwnerAuthGuard } from '../owner/owner.guards.js';
import { AnalyticsService } from './analytics.service.js';

export const analyticsQuerySchema = z.object({
  range: z.enum(['7D', '30D', '90D']).default('7D'),
});

@Controller('analytics')
@UseGuards(OwnerAuthGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get()
  async getDashboard(
    @CurrentOwner() owner: OwnerContext,
    @Query(new ZodValidationPipe(analyticsQuerySchema))
    query: { range: AnalyticsDateRange },
  ): Promise<ApiSuccess<AnalyticsDashboardResponse>> {
    const data = await this.analyticsService.getDashboard(
      owner.workspaceId,
      query.range,
    );
    return { data };
  }
}
