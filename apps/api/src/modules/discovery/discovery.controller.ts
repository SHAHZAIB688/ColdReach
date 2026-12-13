import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  ApiSuccess,
  DiscoveryJobItem,
  DiscoveryResultItem,
  DiscoveryResultsPage,
  CountryInfo,
} from '@coldreach/shared';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { CurrentOwner, type OwnerContext } from '../owner/owner.decorators.js';
import { OwnerAuthGuard } from '../owner/owner.guards.js';
import {
  discoveryResultsQuerySchema,
  startDiscoverySchema,
  updateReviewStatusSchema,
  updateSavedCountrySchema,
  type DiscoveryResultsQueryDto,
  type StartDiscoveryDto,
  type UpdateSavedCountryDto,
} from './discovery.schemas.js';
import { DiscoveryService } from './discovery.service.js';

@Controller('discovery')
@UseGuards(OwnerAuthGuard)
export class DiscoveryController {
  constructor(private readonly discoveryService: DiscoveryService) {}

  @Get('saved-countries')
  async getSavedCountries(
    @CurrentOwner() owner: OwnerContext,
  ): Promise<ApiSuccess<CountryInfo[]>> {
    const data = await this.discoveryService.getSavedCountries(owner.userId);
    return { data };
  }

  @Patch('saved-countries')
  async updateSavedCountry(
    @CurrentOwner() owner: OwnerContext,
    @Body(new ZodValidationPipe(updateSavedCountrySchema))
    input: UpdateSavedCountryDto,
  ): Promise<ApiSuccess<CountryInfo[]>> {
    const data = await this.discoveryService.updateSavedCountry(
      owner.userId,
      input.countryCode,
      input.saved,
    );
    return { data };
  }

  @Post('jobs')
  async startJob(
    @CurrentOwner() owner: OwnerContext,
    @Body(new ZodValidationPipe(startDiscoverySchema)) input: StartDiscoveryDto,
  ): Promise<ApiSuccess<DiscoveryJobItem>> {
    const data = await this.discoveryService.startJob(owner.userId, input);
    return { data };
  }

  @Get('jobs/:jobId')
  async getJob(
    @CurrentOwner() owner: OwnerContext,
    @Param('jobId') jobId: string,
  ): Promise<ApiSuccess<DiscoveryJobItem>> {
    const data = await this.discoveryService.getJob(owner.userId, jobId);
    return { data };
  }

  @Get('results')
  async listResults(
    @CurrentOwner() owner: OwnerContext,
    @Query(new ZodValidationPipe(discoveryResultsQuerySchema))
    query: DiscoveryResultsQueryDto,
  ): Promise<ApiSuccess<DiscoveryResultsPage>> {
    const data = await this.discoveryService.listResults(owner.userId, query);
    return { data };
  }

  @Patch('results/:resultId/review')
  async updateReviewStatus(
    @CurrentOwner() owner: OwnerContext,
    @Param('resultId') resultId: string,
    @Body(new ZodValidationPipe(updateReviewStatusSchema))
    input: { reviewStatus: 'NEW' | 'REVIEWED' | 'IGNORED' },
  ): Promise<ApiSuccess<DiscoveryResultItem>> {
    const data = await this.discoveryService.updateReviewStatus(
      owner.userId,
      resultId,
      input.reviewStatus,
    );
    return { data };
  }
}
