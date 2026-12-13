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
import { CurrentOwner, type OwnerContext } from '../owner/owner.decorators.js';
import { OwnerAuthGuard } from '../owner/owner.guards.js';
import {
  bulkVerifyLeadsSchema,
  type BulkVerifyLeadsDto,
} from './verification.schemas.js';
import { VerificationService } from './verification.service.js';

@Controller('verification')
@UseGuards(OwnerAuthGuard)
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Get('usage')
  async getUsage(
    @CurrentOwner() owner: OwnerContext,
  ): Promise<ApiSuccess<VerificationUsageSummary>> {
    const data = await this.verificationService.getUsageSummary(owner.workspaceId);
    return { data };
  }

  @Get('leads/:leadId/history')
  async getLeadHistory(
    @CurrentOwner() owner: OwnerContext,
    @Param('leadId') leadId: string,
  ): Promise<ApiSuccess<EmailVerificationResultItem[]>> {
    const data = await this.verificationService.getLeadHistory(
      owner.workspaceId,
      leadId,
    );
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('leads/:leadId')
  async verifyLead(
    @CurrentOwner() owner: OwnerContext,
    @Param('leadId') leadId: string,
  ): Promise<ApiSuccess<BulkVerifyLeadsResponse>> {
    const data = await this.verificationService.verifyLead(owner, leadId);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('bulk')
  async bulkVerify(
    @CurrentOwner() owner: OwnerContext,
    @Body(new ZodValidationPipe(bulkVerifyLeadsSchema)) dto: BulkVerifyLeadsDto,
  ): Promise<ApiSuccess<BulkVerifyLeadsResponse>> {
    const data = await this.verificationService.bulkVerifyLeads(owner, dto);
    return { data };
  }
}
