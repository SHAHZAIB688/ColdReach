import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  ApiSuccess,
  EmailAccountItem,
  StartOAuthResponse,
  TestEmailAccountResponse,
} from '@coldreach/shared';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { CurrentOwner, type OwnerContext } from '../owner/owner.decorators.js';
import { OwnerAuthGuard } from '../owner/owner.guards.js';
import {
  completeOAuthSchema,
  connectSmtpSchema,
  oauthProviderSchema,
  type CompleteOAuthDto,
  type ConnectSmtpDto,
} from './email-account.schemas.js';
import { EmailAccountService } from './email-account.service.js';

@Controller('email-accounts')
@UseGuards(OwnerAuthGuard)
export class EmailAccountController {
  constructor(private readonly emailAccountService: EmailAccountService) {}

  @Get()
  async listAccounts(
    @CurrentOwner() owner: OwnerContext,
  ): Promise<ApiSuccess<EmailAccountItem[]>> {
    const data = await this.emailAccountService.listAccounts(owner.workspaceId);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('oauth/:provider/start')
  async startOAuth(
    @CurrentOwner() owner: OwnerContext,
    @Param('provider') providerParam: string,
  ): Promise<ApiSuccess<StartOAuthResponse>> {
    const parsed = oauthProviderSchema.safeParse(providerParam.toUpperCase());
    if (!parsed.success) {
      throw new BadRequestException('Unsupported OAuth provider.');
    }
    const data = await this.emailAccountService.startOAuth(owner, parsed.data);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('oauth/:provider/callback')
  async completeOAuth(
    @CurrentOwner() owner: OwnerContext,
    @Param('provider') providerParam: string,
    @Body(new ZodValidationPipe(completeOAuthSchema)) dto: CompleteOAuthDto,
  ): Promise<ApiSuccess<EmailAccountItem>> {
    const parsed = oauthProviderSchema.safeParse(providerParam.toUpperCase());
    if (!parsed.success) {
      throw new BadRequestException('Unsupported OAuth provider.');
    }
    const data = await this.emailAccountService.completeOAuth(owner, parsed.data, dto);
    return { data };
  }

  @Post('smtp')
  async connectSmtp(
    @CurrentOwner() owner: OwnerContext,
    @Body(new ZodValidationPipe(connectSmtpSchema)) dto: ConnectSmtpDto,
  ): Promise<ApiSuccess<EmailAccountItem>> {
    const data = await this.emailAccountService.connectSmtp(owner, dto);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':accountId/test')
  async testConnection(
    @CurrentOwner() owner: OwnerContext,
    @Param('accountId') accountId: string,
  ): Promise<ApiSuccess<TestEmailAccountResponse>> {
    const data = await this.emailAccountService.testConnection(owner, accountId);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':accountId/disconnect')
  async disconnectAccount(
    @CurrentOwner() owner: OwnerContext,
    @Param('accountId') accountId: string,
  ): Promise<ApiSuccess<EmailAccountItem>> {
    const data = await this.emailAccountService.disconnectAccount(owner, accountId);
    return { data };
  }

  @Delete(':accountId')
  async deleteAccount(
    @CurrentOwner() owner: OwnerContext,
    @Param('accountId') accountId: string,
  ): Promise<ApiSuccess<{ message: string }>> {
    const data = await this.emailAccountService.deleteAccount(owner, accountId);
    return { data };
  }
}
