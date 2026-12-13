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
import { CurrentOwner, type OwnerContext } from '../owner/owner.decorators.js';
import { OwnerAuthGuard } from '../owner/owner.guards.js';
import {
  listConversationsQuerySchema,
  updateConversationSchema,
  webhookEventSchema,
  type ListConversationsQueryDto,
  type UpdateConversationDto,
  type WebhookEventDto,
} from './inbox.schemas.js';
import { InboxService } from './inbox.service.js';

@Controller('inbox')
@UseGuards(OwnerAuthGuard)
export class InboxController {
  constructor(private readonly inboxService: InboxService) {}

  @Get('conversations')
  async listConversations(
    @CurrentOwner() owner: OwnerContext,
    @Query(new ZodValidationPipe(listConversationsQuerySchema))
    query: ListConversationsQueryDto,
  ): Promise<ApiSuccess<ConversationListItem[]>> {
    const data = await this.inboxService.listConversations(owner.workspaceId, query);
    return { data };
  }

  @Get('conversations/:conversationId')
  async getConversation(
    @CurrentOwner() owner: OwnerContext,
    @Param('conversationId') conversationId: string,
  ): Promise<ApiSuccess<ConversationDetailItem>> {
    const data = await this.inboxService.getConversation(
      owner.workspaceId,
      conversationId,
    );
    return { data };
  }

  @Patch('conversations/:conversationId')
  async updateConversation(
    @CurrentOwner() owner: OwnerContext,
    @Param('conversationId') conversationId: string,
    @Body(new ZodValidationPipe(updateConversationSchema))
    dto: UpdateConversationDto,
  ): Promise<ApiSuccess<ConversationDetailItem>> {
    const data = await this.inboxService.updateConversation(
      owner,
      conversationId,
      dto,
    );
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('sync')
  async syncAll(
    @CurrentOwner() owner: OwnerContext,
  ): Promise<ApiSuccess<SyncRepliesResponse>> {
    const data = await this.inboxService.syncWorkspaceReplies(owner);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('sync/:accountId')
  async syncAccount(
    @CurrentOwner() owner: OwnerContext,
    @Param('accountId') accountId: string,
  ): Promise<ApiSuccess<SyncRepliesResponse>> {
    const data = await this.inboxService.syncWorkspaceReplies(owner, accountId);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('webhooks/events')
  async ingestWebhook(
    @CurrentOwner() owner: OwnerContext,
    @Body(new ZodValidationPipe(webhookEventSchema)) dto: WebhookEventDto,
  ): Promise<ApiSuccess<ProviderWebhookEventResponse>> {
    const data = await this.inboxService.ingestWebhookEvent(owner.workspaceId, dto);
    return { data };
  }
}
