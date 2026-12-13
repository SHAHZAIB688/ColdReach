import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  ApiSuccess,
  BulkVerifyLeadsResponse,
  EmailVerificationResultItem,
  VerificationUsageSummary,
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
  bulkVerifyLeadsSchema,
  type BulkVerifyLeadsDto,
} from './verification.schemas.js';
import { VerificationService } from './verification.service.js';

@Controller('workspaces/:workspaceId/verification')
@UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Get('usage')
  async getUsage(
    @CurrentMembership() membership: WorkspaceMembershipContext,
  ): Promise<ApiSuccess<VerificationUsageSummary>> {
    const data = await this.verificationService.getUsageSummary(
      membership.workspaceId,
    );
    return { data };
  }

  @Get('leads/:leadId/history')
  async getLeadHistory(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('leadId') leadId: string,
  ): Promise<ApiSuccess<EmailVerificationResultItem[]>> {
    const data = await this.verificationService.getLeadHistory(
      membership.workspaceId,
      leadId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post('leads/:leadId')
  async verifyLead(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('leadId') leadId: string,
  ): Promise<ApiSuccess<BulkVerifyLeadsResponse>> {
    const data = await this.verificationService.verifyLead(membership, leadId);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post('bulk')
  async bulkVerify(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(bulkVerifyLeadsSchema)) dto: BulkVerifyLeadsDto,
  ): Promise<ApiSuccess<BulkVerifyLeadsResponse>> {
    const data = await this.verificationService.bulkVerifyLeads(membership, dto);
    return { data };
  }
}
