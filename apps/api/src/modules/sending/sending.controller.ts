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
import { CurrentOwner, type OwnerContext } from '../owner/owner.decorators.js';
import { OwnerAuthGuard } from '../owner/owner.guards.js';
import {
  queueEmailJobSchema,
  updateSendingControlsSchema,
  type QueueEmailJobDto,
  type UpdateSendingControlsDto,
} from './sending.schemas.js';
import { SendingService } from './sending.service.js';

@Controller('sending')
@UseGuards(OwnerAuthGuard)
export class SendingController {
  constructor(private readonly sendingService: SendingService) {}

  @Get('jobs')
  async listJobs(
    @CurrentOwner() owner: OwnerContext,
    @Query('status') status?: EmailJobStatus,
  ): Promise<ApiSuccess<EmailJobItem[]>> {
    const data = await this.sendingService.listJobs(owner.workspaceId, status);
    return { data };
  }

  @Get('dead-letter')
  async listDeadLetter(
    @CurrentOwner() owner: OwnerContext,
  ): Promise<ApiSuccess<EmailJobItem[]>> {
    const data = await this.sendingService.listDeadLetterJobs(owner.workspaceId);
    return { data };
  }

  @Post('jobs')
  async queueEmail(
    @CurrentOwner() owner: OwnerContext,
    @Body(new ZodValidationPipe(queueEmailJobSchema)) dto: QueueEmailJobDto,
  ): Promise<ApiSuccess<EmailJobItem>> {
    const data = await this.sendingService.queueEmail(owner, dto);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('dead-letter/:jobId/retry')
  async retryDeadLetter(
    @CurrentOwner() owner: OwnerContext,
    @Param('jobId') jobId: string,
  ): Promise<ApiSuccess<EmailJobItem>> {
    const data = await this.sendingService.retryDeadLetterJob(owner, jobId);
    return { data };
  }

  @Patch('accounts/:accountId/controls')
  async updateControls(
    @CurrentOwner() owner: OwnerContext,
    @Param('accountId') accountId: string,
    @Body(new ZodValidationPipe(updateSendingControlsSchema))
    dto: UpdateSendingControlsDto,
  ): Promise<ApiSuccess<unknown>> {
    const data = await this.sendingService.updateAccountSendingControls(
      owner,
      accountId,
      dto,
    );
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('accounts/:accountId/pause')
  async pauseAccount(
    @CurrentOwner() owner: OwnerContext,
    @Param('accountId') accountId: string,
  ): Promise<ApiSuccess<unknown>> {
    const data = await this.sendingService.updateAccountSendingControls(owner, accountId, {
      isPaused: true,
    });
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('accounts/:accountId/resume')
  async resumeAccount(
    @CurrentOwner() owner: OwnerContext,
    @Param('accountId') accountId: string,
  ): Promise<ApiSuccess<unknown>> {
    const data = await this.sendingService.updateAccountSendingControls(owner, accountId, {
      isPaused: false,
    });
    return { data };
  }
}
