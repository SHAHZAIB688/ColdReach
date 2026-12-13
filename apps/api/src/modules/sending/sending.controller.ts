import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { ApiSuccess, EmailJobItem, EmailJobStatus } from '@coldreach/shared';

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
  queueEmailJobSchema,
  updateSendingControlsSchema,
  type QueueEmailJobDto,
  type UpdateSendingControlsDto,
} from './sending.schemas.js';
import { SendingService } from './sending.service.js';

@Controller('workspaces/:workspaceId/sending')
@UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
export class SendingController {
  constructor(private readonly sendingService: SendingService) {}

  @Get('jobs')
  async listJobs(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Query('status') status?: EmailJobStatus,
  ): Promise<ApiSuccess<EmailJobItem[]>> {
    const data = await this.sendingService.listJobs(membership.workspaceId, status);
    return { data };
  }

  @Get('dead-letter')
  async listDeadLetter(
    @CurrentMembership() membership: WorkspaceMembershipContext,
  ): Promise<ApiSuccess<EmailJobItem[]>> {
    const data = await this.sendingService.listDeadLetterJobs(membership.workspaceId);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Post('jobs')
  async queueEmail(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(queueEmailJobSchema)) dto: QueueEmailJobDto,
  ): Promise<ApiSuccess<EmailJobItem>> {
    const data = await this.sendingService.queueEmail(membership, dto);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post('dead-letter/:jobId/retry')
  async retryDeadLetter(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('jobId') jobId: string,
  ): Promise<ApiSuccess<EmailJobItem>> {
    const data = await this.sendingService.retryDeadLetterJob(membership, jobId);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN')
  @Patch('accounts/:accountId/controls')
  async updateControls(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('accountId') accountId: string,
    @Body(new ZodValidationPipe(updateSendingControlsSchema))
    dto: UpdateSendingControlsDto,
  ): Promise<ApiSuccess<unknown>> {
    const data = await this.sendingService.updateAccountSendingControls(
      membership,
      accountId,
      dto,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN')
  @HttpCode(HttpStatus.OK)
  @Post('accounts/:accountId/pause')
  async pauseAccount(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('accountId') accountId: string,
  ): Promise<ApiSuccess<unknown>> {
    const data = await this.sendingService.updateAccountSendingControls(
      membership,
      accountId,
      { isPaused: true },
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN')
  @HttpCode(HttpStatus.OK)
  @Post('accounts/:accountId/resume')
  async resumeAccount(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('accountId') accountId: string,
  ): Promise<ApiSuccess<unknown>> {
    const data = await this.sendingService.updateAccountSendingControls(
      membership,
      accountId,
      { isPaused: false },
    );
    return { data };
  }
}
