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
import {
  CurrentMembership,
  WorkspaceRoles,
  type WorkspaceMembershipContext,
} from '../workspaces/workspace.decorators.js';
import {
  WorkspaceMemberGuard,
  WorkspaceRolesGuard,
} from '../workspaces/workspace.guards.js';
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

@Controller('workspaces/:workspaceId/campaigns')
@UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
export class CampaignController {
  constructor(private readonly campaignService: CampaignService) {}

  @Get()
  async listCampaigns(
    @CurrentMembership() membership: WorkspaceMembershipContext,
  ): Promise<ApiSuccess<CampaignSummaryItem[]>> {
    const data = await this.campaignService.listCampaigns(membership.workspaceId);
    return { data };
  }

  @Get(':campaignId')
  async getCampaign(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.getCampaign(
      membership.workspaceId,
      campaignId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Post()
  async createCampaign(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(createCampaignSchema)) dto: CreateCampaignDto,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.createCampaign(membership, dto);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Patch(':campaignId')
  async updateCampaign(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('campaignId') campaignId: string,
    @Body(new ZodValidationPipe(updateCampaignSchema)) dto: UpdateCampaignDto,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.updateCampaign(
      membership,
      campaignId,
      dto,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Post(':campaignId/duplicate')
  async duplicateCampaign(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.duplicateCampaign(
      membership,
      campaignId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Delete(':campaignId')
  async deleteCampaign(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<{ message: string }>> {
    const data = await this.campaignService.deleteCampaign(
      membership,
      campaignId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post(':campaignId/archive')
  async archiveCampaign(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.archiveCampaign(
      membership,
      campaignId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post(':campaignId/pause')
  async pauseCampaign(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.pauseCampaign(
      membership,
      campaignId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post(':campaignId/resume')
  async resumeCampaign(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<CampaignDetailItem>> {
    const data = await this.campaignService.resumeCampaign(
      membership,
      campaignId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post(':campaignId/launch')
  async launchCampaign(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('campaignId') campaignId: string,
  ): Promise<ApiSuccess<CampaignLaunchResult>> {
    const data = await this.campaignService.launchCampaign(
      membership,
      campaignId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post('editor/preview')
  async previewEmail(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(previewEmailSchema)) dto: PreviewEmailDto,
  ): Promise<ApiSuccess<PreviewEmailResponse>> {
    const data = await this.campaignService.previewEmail(
      membership.workspaceId,
      dto,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post('editor/test-send')
  async sendTestEmail(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(sendTestEmailSchema)) dto: SendTestEmailDto,
  ): Promise<ApiSuccess<EmailJobItem>> {
    const data = await this.campaignService.sendTestEmail(membership, dto);
    return { data };
  }
}
