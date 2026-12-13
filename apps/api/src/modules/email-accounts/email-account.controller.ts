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
  completeOAuthSchema,
  connectSmtpSchema,
  oauthProviderSchema,
  type CompleteOAuthDto,
  type ConnectSmtpDto,
} from './email-account.schemas.js';
import { EmailAccountService } from './email-account.service.js';

@Controller('workspaces/:workspaceId/email-accounts')
@UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
export class EmailAccountController {
  constructor(private readonly emailAccountService: EmailAccountService) {}

  @Get()
  async listAccounts(
    @CurrentMembership() membership: WorkspaceMembershipContext,
  ): Promise<ApiSuccess<EmailAccountItem[]>> {
    const data = await this.emailAccountService.listAccounts(membership.workspaceId);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post('oauth/:provider/start')
  async startOAuth(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('provider') providerParam: string,
  ): Promise<ApiSuccess<StartOAuthResponse>> {
    const parsed = oauthProviderSchema.safeParse(providerParam.toUpperCase());
    if (!parsed.success) {
      throw new BadRequestException('Unsupported OAuth provider.');
    }
    const data = await this.emailAccountService.startOAuth(membership, parsed.data);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post('oauth/:provider/callback')
  async completeOAuth(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('provider') providerParam: string,
    @Body(new ZodValidationPipe(completeOAuthSchema)) dto: CompleteOAuthDto,
  ): Promise<ApiSuccess<EmailAccountItem>> {
    const parsed = oauthProviderSchema.safeParse(providerParam.toUpperCase());
    if (!parsed.success) {
      throw new BadRequestException('Unsupported OAuth provider.');
    }
    const data = await this.emailAccountService.completeOAuth(
      membership,
      parsed.data,
      dto,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Post('smtp')
  async connectSmtp(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(connectSmtpSchema)) dto: ConnectSmtpDto,
  ): Promise<ApiSuccess<EmailAccountItem>> {
    const data = await this.emailAccountService.connectSmtp(membership, dto);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post(':accountId/test')
  async testConnection(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('accountId') accountId: string,
  ): Promise<ApiSuccess<TestEmailAccountResponse>> {
    const data = await this.emailAccountService.testConnection(
      membership,
      accountId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post(':accountId/disconnect')
  async disconnectAccount(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('accountId') accountId: string,
  ): Promise<ApiSuccess<EmailAccountItem>> {
    const data = await this.emailAccountService.disconnectAccount(
      membership,
      accountId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Delete(':accountId')
  async deleteAccount(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('accountId') accountId: string,
  ): Promise<ApiSuccess<{ message: string }>> {
    const data = await this.emailAccountService.deleteAccount(
      membership,
      accountId,
    );
    return { data };
  }
}
