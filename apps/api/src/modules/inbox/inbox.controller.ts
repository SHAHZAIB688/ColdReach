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
import type {
  ApiSuccess,
  ConversationDetailItem,
  ConversationListItem,
  ProviderWebhookEventResponse,
  SyncRepliesResponse,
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
  listConversationsQuerySchema,
  updateConversationSchema,
  webhookEventSchema,
  type ListConversationsQueryDto,
  type UpdateConversationDto,
  type WebhookEventDto,
} from './inbox.schemas.js';
import { InboxService } from './inbox.service.js';

@Controller('workspaces/:workspaceId/inbox')
@UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
export class InboxController {
  constructor(private readonly inboxService: InboxService) {}

  @Get('conversations')
  async listConversations(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Query(new ZodValidationPipe(listConversationsQuerySchema))
    query: ListConversationsQueryDto,
  ): Promise<ApiSuccess<ConversationListItem[]>> {
    const data = await this.inboxService.listConversations(
      membership.workspaceId,
      query,
    );
    return { data };
  }

  @Get('conversations/:conversationId')
  async getConversation(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('conversationId') conversationId: string,
  ): Promise<ApiSuccess<ConversationDetailItem>> {
    const data = await this.inboxService.getConversation(
      membership.workspaceId,
      conversationId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Patch('conversations/:conversationId')
  async updateConversation(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('conversationId') conversationId: string,
    @Body(new ZodValidationPipe(updateConversationSchema))
    dto: UpdateConversationDto,
  ): Promise<ApiSuccess<ConversationDetailItem>> {
    const data = await this.inboxService.updateConversation(
      membership,
      conversationId,
      dto,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post('sync')
  async syncAll(
    @CurrentMembership() membership: WorkspaceMembershipContext,
  ): Promise<ApiSuccess<SyncRepliesResponse>> {
    const data = await this.inboxService.syncWorkspaceReplies(membership);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post('sync/:accountId')
  async syncAccount(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('accountId') accountId: string,
  ): Promise<ApiSuccess<SyncRepliesResponse>> {
    const data = await this.inboxService.syncWorkspaceReplies(
      membership,
      accountId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post('webhooks/events')
  async ingestWebhook(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(webhookEventSchema)) dto: WebhookEventDto,
  ): Promise<ApiSuccess<ProviderWebhookEventResponse>> {
    const data = await this.inboxService.ingestWebhookEvent(
      membership.workspaceId,
      dto,
    );
    return { data };
  }
}
