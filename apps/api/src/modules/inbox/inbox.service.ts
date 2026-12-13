import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@coldreach/database';
import type {
  ConversationDetailItem,
  ConversationListItem,
  ConversationStatus,
  EmailDirection,
  EmailMessageStatus,
  EmailProvider,
  LeadStatus,
  ProviderWebhookEventResponse,
  SyncRepliesResponse,
} from '@coldreach/shared';

import {
  decryptJsonCredential,
  encryptJsonCredential,
  resolveEncryptionKey,
} from '../../common/crypto/credential-cipher.js';
import { normalizeEmail } from '../../common/crypto/token.util.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { env } from '../../config/env.js';
import { GmailProviderAdapter } from '../email-accounts/providers/gmail.provider.js';
import { MicrosoftProviderAdapter } from '../email-accounts/providers/microsoft.provider.js';
import type { OAuthCredentialsPayload } from '../email-accounts/providers/provider.types.js';
import type { WorkspaceMembershipContext } from '../workspaces/workspace.decorators.js';
import {
  InboxSyncProvider,
  type ProviderInboundMessage,
} from './inbox-sync.provider.js';
import type {
  ListConversationsQueryDto,
  UpdateConversationDto,
  WebhookEventDto,
} from './inbox.schemas.js';

@Injectable()
export class InboxService {
  private readonly encryptionKey: Buffer;

  constructor(
    private readonly prisma: PrismaService,
    private readonly syncProvider: InboxSyncProvider,
    private readonly gmailAdapter: GmailProviderAdapter,
    private readonly microsoftAdapter: MicrosoftProviderAdapter,
  ) {
    this.encryptionKey = resolveEncryptionKey(
      env.CREDENTIALS_ENCRYPTION_KEY,
      env.NODE_ENV,
    );
  }

  async listConversations(
    workspaceId: string,
    query: ListConversationsQueryDto,
  ): Promise<ConversationListItem[]> {
    const where: Prisma.ConversationWhereInput = { workspaceId };
    if (query.status) where.status = query.status;
    if (query.isRead !== undefined) where.isRead = query.isRead;
    if (query.emailAccountId) where.emailAccountId = query.emailAccountId;
    if (query.search) {
      where.OR = [
        { subject: { contains: query.search, mode: 'insensitive' } },
        { lead: { email: { contains: query.search, mode: 'insensitive' } } },
        { lead: { firstName: { contains: query.search, mode: 'insensitive' } } },
        { lead: { lastName: { contains: query.search, mode: 'insensitive' } } },
        { lead: { companyName: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const rows = await this.prisma.client.conversation.findMany({
      where,
      orderBy: [{ lastMessageAt: 'desc' }, { updatedAt: 'desc' }],
      take: 100,
      include: {
        lead: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            companyName: true,
            jobTitle: true,
            status: true,
            tags: true,
          },
        },
        emailAccount: {
          select: {
            id: true,
            emailAddress: true,
            provider: true,
          },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { textBody: true },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      workspaceId: row.workspaceId,
      status: row.status as ConversationStatus,
      isRead: row.isRead,
      subject: row.subject,
      campaignId: row.campaignId,
      emailAccountId: row.emailAccountId,
      emailAccountAddress: row.emailAccount.emailAddress,
      emailAccountProvider: row.emailAccount.provider as EmailProvider,
      repliedAt: row.repliedAt ? row.repliedAt.toISOString() : null,
      lastMessageAt: row.lastMessageAt ? row.lastMessageAt.toISOString() : null,
      lastMessagePreview: row.messages[0]?.textBody?.slice(0, 160) ?? null,
      lead: {
        id: row.lead.id,
        email: row.lead.email,
        firstName: row.lead.firstName,
        lastName: row.lead.lastName,
        companyName: row.lead.companyName,
        jobTitle: row.lead.jobTitle,
        status: row.lead.status as LeadStatus,
        tags: row.lead.tags,
      },
    }));
  }

  async getConversation(
    workspaceId: string,
    conversationId: string,
  ): Promise<ConversationDetailItem> {
    const row = await this.prisma.client.conversation.findFirst({
      where: { id: conversationId, workspaceId },
      include: {
        lead: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            companyName: true,
            jobTitle: true,
            status: true,
            tags: true,
          },
        },
        emailAccount: {
          select: {
            id: true,
            emailAddress: true,
            provider: true,
          },
        },
        messages: {
          orderBy: [{ sentAt: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });

    if (!row) {
      throw new NotFoundException('Conversation not found.');
    }

    const lastMessage = row.messages[row.messages.length - 1];
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      status: row.status as ConversationStatus,
      isRead: row.isRead,
      subject: row.subject,
      campaignId: row.campaignId,
      emailAccountId: row.emailAccountId,
      emailAccountAddress: row.emailAccount.emailAddress,
      emailAccountProvider: row.emailAccount.provider as EmailProvider,
      repliedAt: row.repliedAt ? row.repliedAt.toISOString() : null,
      lastMessageAt: row.lastMessageAt ? row.lastMessageAt.toISOString() : null,
      lastMessagePreview: lastMessage?.textBody?.slice(0, 160) ?? null,
      lead: {
        id: row.lead.id,
        email: row.lead.email,
        firstName: row.lead.firstName,
        lastName: row.lead.lastName,
        companyName: row.lead.companyName,
        jobTitle: row.lead.jobTitle,
        status: row.lead.status as LeadStatus,
        tags: row.lead.tags,
      },
      messages: row.messages.map((m) => ({
        id: m.id,
        direction: m.direction as EmailDirection,
        status: m.status as EmailMessageStatus,
        fromAddress: m.fromAddress,
        toAddress: m.toAddress,
        subject: m.subject,
        textBody: m.textBody,
        sentAt: m.sentAt ? m.sentAt.toISOString() : null,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }

  async updateConversation(
    actor: WorkspaceMembershipContext,
    conversationId: string,
    dto: UpdateConversationDto,
  ): Promise<ConversationDetailItem> {
    const existing = await this.prisma.client.conversation.findFirst({
      where: { id: conversationId, workspaceId: actor.workspaceId },
      select: { id: true, emailAccountId: true },
    });
    if (!existing) {
      throw new NotFoundException('Conversation not found.');
    }

    await this.prisma.client.conversation.update({
      where: {
        id_workspaceId_emailAccountId: {
          id: existing.id,
          workspaceId: actor.workspaceId,
          emailAccountId: existing.emailAccountId,
        },
      },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.isRead !== undefined ? { isRead: dto.isRead } : {}),
      },
    });

    return this.getConversation(actor.workspaceId, conversationId);
  }

  async syncWorkspaceReplies(
    actor: WorkspaceMembershipContext,
    accountId?: string,
  ): Promise<SyncRepliesResponse> {
    const accounts = await this.prisma.client.emailAccount.findMany({
      where: {
        workspaceId: actor.workspaceId,
        ...(accountId ? { id: accountId } : { status: 'ACTIVE' }),
      },
    });

    if (accountId && accounts.length === 0) {
      throw new NotFoundException('Email account not found.');
    }

    if (accountId && accounts[0]?.provider === 'SMTP') {
      throw new BadRequestException(
        'SMTP accounts do not provide incoming email access. Connect Gmail or Microsoft Graph to sync replies.',
      );
    }

    let accountsSynced = 0;
    let messagesIngested = 0;
    let repliesMatched = 0;
    const skippedAccounts: Array<{ emailAddress: string; reason: string }> = [];

    for (const account of accounts) {
      if (account.provider === 'SMTP') {
        skippedAccounts.push({
          emailAddress: account.emailAddress,
          reason: 'SMTP is send-only and does not support incoming email sync.',
        });
        continue;
      }

      if (
        account.status !== 'ACTIVE' ||
        !account.credentialsCiphertext ||
        !account.credentialsNonce
      ) {
        skippedAccounts.push({
          emailAddress: account.emailAddress,
          reason: `Account is ${account.status}.`,
        });
        continue;
      }

      let creds = decryptJsonCredential<OAuthCredentialsPayload>(
        account.credentialsCiphertext,
        account.credentialsNonce,
        this.encryptionKey,
      );

      const exp = creds.expiresAt ? Date.parse(creds.expiresAt) : NaN;
      if (!Number.isNaN(exp) && exp <= Date.now() + 60_000 && creds.refreshToken) {
        creds =
          account.provider === 'GMAIL'
            ? await this.gmailAdapter.refreshToken(creds)
            : await this.microsoftAdapter.refreshToken(creds);
        const reEncrypted = encryptJsonCredential(creds, this.encryptionKey);
        await this.prisma.client.emailAccount.update({
          where: {
            id_workspaceId: { id: account.id, workspaceId: actor.workspaceId },
          },
          data: {
            credentialsCiphertext: Uint8Array.from(reEncrypted.ciphertext),
            credentialsNonce: Uint8Array.from(reEncrypted.nonce),
            credentialExpiresAt: creds.expiresAt ? new Date(creds.expiresAt) : null,
          },
        });
      }

      const inboundMessages =
        account.provider === 'GMAIL'
          ? await this.syncProvider.fetchGmailInboundMessages(creds.accessToken)
          : await this.syncProvider.fetchMicrosoftInboundMessages(creds.accessToken);

      accountsSynced += 1;
      for (const msg of inboundMessages) {
        const res = await this.ingestInboundMessage(
          actor.workspaceId,
          account.id,
          account.emailAddress,
          msg,
        );
        if (res.ingested) messagesIngested += 1;
        if (res.matchedReply) repliesMatched += 1;
      }

      await this.prisma.client.emailAccount.update({
        where: {
          id_workspaceId: { id: account.id, workspaceId: actor.workspaceId },
        },
        data: { lastCheckedAt: new Date() },
      });
    }

    return {
      accountsSynced,
      messagesIngested,
      repliesMatched,
      skippedAccounts,
    };
  }

  async ingestInboundMessage(
    workspaceId: string,
    emailAccountId: string,
    accountEmailAddress: string,
    msg: ProviderInboundMessage,
  ): Promise<{ ingested: boolean; matchedReply: boolean }> {
    const existingMessage = await this.prisma.client.emailMessage.findUnique({
      where: {
        workspaceId_emailAccountId_providerMessageId: {
          workspaceId,
          emailAccountId,
          providerMessageId: msg.providerMessageId,
        },
      },
      select: { id: true },
    });
    if (existingMessage) {
      return { ingested: false, matchedReply: false };
    }

    const fromEmail = normalizeEmail(msg.fromEmail);
    const lead = await this.prisma.client.lead.findUnique({
      where: { workspaceId_email: { workspaceId, email: fromEmail } },
      select: { id: true, email: true, status: true },
    });

    if (!lead) {
      return { ingested: false, matchedReply: false };
    }

    const activeCampaignLead = await this.prisma.client.campaignLead.findFirst({
      where: {
        workspaceId,
        leadId: lead.id,
        status: { in: ['PENDING', 'ACTIVE'] },
      },
      orderBy: { enrolledAt: 'desc' },
      select: { id: true, campaignId: true },
    });

    await this.prisma.client.$transaction(async (tx) => {
      let conversation = msg.providerThreadId
        ? await tx.conversation.findUnique({
            where: {
              workspaceId_emailAccountId_providerThreadId: {
                workspaceId,
                emailAccountId,
                providerThreadId: msg.providerThreadId,
              },
            },
          })
        : null;

      if (!conversation) {
        conversation = await tx.conversation.findFirst({
          where: { workspaceId, emailAccountId, leadId: lead.id },
          orderBy: { createdAt: 'desc' },
        });
      }

      if (conversation) {
        conversation = await tx.conversation.update({
          where: {
            id_workspaceId_emailAccountId: {
              id: conversation.id,
              workspaceId,
              emailAccountId,
            },
          },
          data: {
            status: 'OPEN',
            isRead: false,
            repliedAt: msg.receivedAt,
            lastMessageAt: msg.receivedAt,
            ...(msg.subject && !conversation.subject ? { subject: msg.subject } : {}),
            ...(activeCampaignLead?.campaignId && !conversation.campaignId
              ? { campaignId: activeCampaignLead.campaignId }
              : {}),
          },
        });
      } else {
        conversation = await tx.conversation.create({
          data: {
            workspaceId,
            leadId: lead.id,
            emailAccountId,
            campaignId: activeCampaignLead?.campaignId ?? null,
            providerThreadId: msg.providerThreadId,
            subject: msg.subject,
            status: 'OPEN',
            isRead: false,
            repliedAt: msg.receivedAt,
            lastMessageAt: msg.receivedAt,
          },
        });
      }

      await tx.emailMessage.create({
        data: {
          workspaceId,
          emailAccountId,
          conversationId: conversation.id,
          providerMessageId: msg.providerMessageId,
          direction: 'INBOUND',
          status: 'RECEIVED',
          fromAddress: fromEmail,
          toAddress: msg.toEmail || accountEmailAddress,
          subject: msg.subject,
          textBody: msg.textBody,
          sentAt: msg.receivedAt,
        },
      });

      await tx.lead.update({
        where: { id_workspaceId: { id: lead.id, workspaceId } },
        data: { status: 'REPLIED' },
      });

      // Stop future automated sequence steps on qualifying reply
      await tx.campaignLead.updateMany({
        where: {
          workspaceId,
          leadId: lead.id,
          status: { in: ['PENDING', 'ACTIVE'] },
        },
        data: { status: 'REPLIED' },
      });

      const activeCampaignLeads = await tx.campaignLead.findMany({
        where: { workspaceId, leadId: lead.id },
        select: { id: true },
      });
      if (activeCampaignLeads.length > 0) {
        await tx.emailJob.updateMany({
          where: {
            workspaceId,
            campaignLeadId: { in: activeCampaignLeads.map((c) => c.id) },
            status: { in: ['PENDING', 'SCHEDULED'] },
          },
          data: { status: 'CANCELLED', lastErrorCode: 'STOPPED_ON_REPLIED' },
        });
      }

      await tx.emailEvent.create({
        data: {
          workspaceId,
          providerEventId: `reply:${emailAccountId}:${msg.providerMessageId}`,
          type: 'REPLIED',
          occurredAt: msg.receivedAt,
          metadata: {
            leadId: lead.id,
            ...(activeCampaignLead?.campaignId
              ? { campaignId: activeCampaignLead.campaignId }
              : {}),
          },
        },
      });
    });

    return { ingested: true, matchedReply: true };
  }

  async ingestWebhookEvent(
    workspaceId: string,
    dto: WebhookEventDto,
  ): Promise<ProviderWebhookEventResponse> {
    const existing = await this.prisma.client.emailEvent.findUnique({
      where: {
        workspaceId_providerEventId: {
          workspaceId,
          providerEventId: dto.providerEventId,
        },
      },
      select: { id: true },
    });

    if (existing) {
      return { recorded: false, deduplicated: true };
    }

    const occurredAt = new Date(dto.occurredAt);
    await this.prisma.client.emailEvent.create({
      data: {
        workspaceId,
        emailJobId: dto.emailJobId ?? null,
        emailMessageId: dto.emailMessageId ?? null,
        providerEventId: dto.providerEventId,
        type: dto.type,
        occurredAt,
        ...(dto.metadata
          ? { metadata: dto.metadata as Prisma.InputJsonValue }
          : {}),
      },
    });

    if (dto.emailJobId && ['BOUNCED', 'COMPLAINED', 'REPLIED'].includes(dto.type)) {
      const job = await this.prisma.client.emailJob.findUnique({
        where: { id_workspaceId: { id: dto.emailJobId, workspaceId } },
        select: { toEmail: true, campaignId: true, campaignLeadId: true },
      });

      if (job?.campaignId && job.campaignLeadId) {
        const nextStatus =
          dto.type === 'REPLIED'
            ? 'REPLIED'
            : dto.type === 'BOUNCED'
              ? 'BOUNCED'
              : 'UNSUBSCRIBED';

        await this.prisma.client.$transaction([
          this.prisma.client.campaignLead.updateMany({
            where: {
              id: job.campaignLeadId,
              workspaceId,
              campaignId: job.campaignId,
            },
            data: { status: nextStatus },
          }),
          this.prisma.client.emailJob.updateMany({
            where: {
              workspaceId,
              campaignId: job.campaignId,
              campaignLeadId: job.campaignLeadId,
              status: { in: ['PENDING', 'SCHEDULED'] },
            },
            data: { status: 'CANCELLED', lastErrorCode: `STOPPED_ON_${dto.type}` },
          }),
        ]);
      }

      if (job?.toEmail && (dto.type === 'BOUNCED' || dto.type === 'COMPLAINED')) {
        const email = normalizeEmail(job.toEmail);
        await this.prisma.client.$transaction([
          this.prisma.client.suppression.upsert({
            where: { workspaceId_email: { workspaceId, email } },
            update: {},
            create: {
              workspaceId,
              email,
              reason: dto.type === 'BOUNCED' ? 'HARD_BOUNCE' : 'COMPLAINT',
              source: 'webhook',
            },
          }),
          this.prisma.client.lead.updateMany({
            where: { workspaceId, email },
            data: { status: dto.type === 'BOUNCED' ? 'BOUNCED' : 'UNSUBSCRIBED' },
          }),
        ]);
      }
    }

    return { recorded: true, deduplicated: false };
  }
}
