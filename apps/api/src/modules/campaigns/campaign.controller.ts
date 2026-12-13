import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  ApiSuccess,
  CampaignDetailItem,
  CampaignLaunchResult,
  CampaignSummaryItem,
  EmailJobItem,
  PreviewEmailResponse,
} from '@coldreach/shared';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { CurrentOwner, type OwnerContext } from '../owner/owner.decorators.js';
import { OwnerAuthGuard } from '../owner/owner.guards.js';
import {
  createCampaignSchema,
  previewEmailSchema,
  sendTestEmailSchema,
  updateCampaignSchema,
  type CreateCampaignDto,
  type PreviewEmailDto,
  type SendTestEmailDto,
  type UpdateCampaignDto,
} from './campaign.schemas.js';
import { CampaignService } from './campaign.service.js';

@Controller('campaigns')
@UseGuards(OwnerAuthGuard)
export class CampaignController {
  constructor(private readonly campaignService: CampaignService) {}

  @Get()
  async listCampaigns(
    @CurrentOwner() owner: OwnerContext,
  ): Promise<ApiSuccess<CampaignSummaryItem[]>> {
    const data = await this.campaignService.listCampaigns(owner.workspaceId);
    return { data };
  }

  @Get(':campaignId')
  async getCampaign(
    @CurrentOwner() owner: OwnerContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.getCampaign(owner.workspaceId, campaignId);
    return { data };
  }

  @Post()
  async createCampaign(
    @CurrentOwner() owner: OwnerContext,
    @Body(new ZodValidationPipe(createCampaignSchema)) dto: CreateCampaignDto,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.createCampaign(owner, dto);
    return { data };
  }

  @Patch(':campaignId')
  async updateCampaign(
    @CurrentOwner() owner: OwnerContext,
    @Param('campaignId') campaignId: string,
    @Body(new ZodValidationPipe(updateCampaignSchema)) dto: UpdateCampaignDto,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.updateCampaign(owner, campaignId, dto);
    return { data };
  }

  @Post(':campaignId/duplicate')
  async duplicateCampaign(
    @CurrentOwner() owner: OwnerContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.duplicateCampaign(owner, campaignId);
    return { data };
  }

  @Delete(':campaignId')
  async deleteCampaign(
    @CurrentOwner() owner: OwnerContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<{ message: string }>> {
    const data = await this.campaignService.deleteCampaign(owner, campaignId);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':campaignId/archive')
  async archiveCampaign(
    @CurrentOwner() owner: OwnerContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.archiveCampaign(owner, campaignId);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':campaignId/pause')
  async pauseCampaign(
    @CurrentOwner() owner: OwnerContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.pauseCampaign(owner, campaignId);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':campaignId/resume')
  async resumeCampaign(
    @CurrentOwner() owner: OwnerContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.resumeCampaign(owner, campaignId);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':campaignId/launch')
  async launchCampaign(
    @CurrentOwner() owner: OwnerContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<CampaignLaunchResult>> {
    const data = await this.campaignService.launchCampaign(owner, campaignId);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('editor/preview')
  async previewEmail(
    @CurrentOwner() owner: OwnerContext,
    @Body(new ZodValidationPipe(previewEmailSchema)) dto: PreviewEmailDto,
  ): Promise<ApiSuccess<PreviewEmailResponse>> {
    const data = await this.campaignService.previewEmail(owner.workspaceId, dto);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('editor/test-send')
  async sendTestEmail(
    @CurrentOwner() owner: OwnerContext,
    @Body(new ZodValidationPipe(sendTestEmailSchema)) dto: SendTestEmailDto,
  ): Promise<ApiSuccess<EmailJobItem>> {
    const data = await this.campaignService.sendTestEmail(owner, dto);
    return { data };
  }
}
