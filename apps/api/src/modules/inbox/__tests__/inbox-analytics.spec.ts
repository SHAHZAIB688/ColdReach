process.env.NODE_ENV ??= 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/coldreach_test';

import assert from 'node:assert/strict';
import { BadRequestException } from '@nestjs/common';
import { describe, it } from 'node:test';

import type { PrismaService } from '../../../common/prisma/prisma.service.js';
import { AnalyticsService } from '../../analytics/analytics.service.js';
import { GmailProviderAdapter } from '../../email-accounts/providers/gmail.provider.js';
import { MicrosoftProviderAdapter } from '../../email-accounts/providers/microsoft.provider.js';
import type { WorkspaceMembershipContext } from '../../workspaces/workspace.decorators.js';
import { InboxSyncProvider } from '../inbox-sync.provider.js';
import { InboxService } from '../inbox.service.js';

function createActor(): WorkspaceMembershipContext {
  return {
    id: 'mem-1',
    workspaceId: 'ws-1',
    userId: 'user-1',
    role: 'OWNER',
    workspace: {
      id: 'ws-1',
      name: 'Test Workspace',
      slug: 'test-workspace',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };
}

describe('InboxService webhook idempotency, reply matching, and SMTP guard', () => {
  it('deduplicates webhook events and stops sequences on BOUNCED', async () => {
    const seenEvents = new Set<string>();
    let suppressedEmail: string | undefined;
    let cancelledCount = 0;

    const mockPrisma = {
      client: {
        emailEvent: {
          findUnique: async (args: {
            where: { workspaceId_providerEventId: { providerEventId: string } };
          }) =>
            seenEvents.has(args.where.workspaceId_providerEventId.providerEventId)
              ? { id: 'evt-1' }
              : null,
          create: async (args: { data: { providerEventId: string } }) => {
            seenEvents.add(args.data.providerEventId);
            return { id: 'evt-1' };
          },
        },
        emailJob: {
          findUnique: async () => ({
            toEmail: 'bounced@example.com',
            campaignId: 'camp-1',
            campaignLeadId: 'cl-1',
          }),
          updateMany: async () => {
            cancelledCount += 1;
            return { count: 2 };
          },
        },
        campaignLead: {
          updateMany: async () => ({ count: 1 }),
        },
        suppression: {
          upsert: async (args: { create: { email: string } }) => {
            suppressedEmail = args.create.email;
            return {};
          },
        },
        lead: {
          updateMany: async () => ({ count: 1 }),
        },
        $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
      },
    } as unknown as PrismaService;

    const service = new InboxService(
      mockPrisma,
      new InboxSyncProvider(),
      new GmailProviderAdapter(),
      new MicrosoftProviderAdapter(),
    );

    const first = await service.ingestWebhookEvent('ws-1', {
      providerEventId: 'wh-evt-100',
      type: 'BOUNCED',
      occurredAt: new Date().toISOString(),
      emailJobId: 'job-1',
    });
    assert.deepEqual(first, { recorded: true, deduplicated: false });
    assert.equal(suppressedEmail, 'bounced@example.com');
    assert.equal(cancelledCount, 1);

    const duplicate = await service.ingestWebhookEvent('ws-1', {
      providerEventId: 'wh-evt-100',
      type: 'BOUNCED',
      occurredAt: new Date().toISOString(),
      emailJobId: 'job-1',
    });
    assert.deepEqual(duplicate, { recorded: false, deduplicated: true });
    assert.equal(cancelledCount, 1);
  });

  it('matches inbound replies to lead & campaign, creates unread conversation, and stops follow-ups', async () => {
    const storedMessages = new Set<string>();
    let createdConversation: Record<string, unknown> | null = null;
    let leadStatusAfter: string | undefined;
    let campaignLeadStatusAfter: string | undefined;
    let cancelledJobs = 0;

    const mockPrisma = {
      client: {
        emailMessage: {
          findUnique: async (args: {
            where: {
              workspaceId_emailAccountId_providerMessageId: {
                providerMessageId: string;
              };
            };
          }) =>
            storedMessages.has(
              args.where.workspaceId_emailAccountId_providerMessageId
                .providerMessageId,
            )
              ? { id: 'msg-1' }
              : null,
          create: async (args: { data: { providerMessageId: string } }) => {
            storedMessages.add(args.data.providerMessageId);
            return { id: 'msg-1' };
          },
        },
        lead: {
          findUnique: async () => ({
            id: 'lead-1',
            email: 'jordan@acme.com',
            status: 'CONTACTED',
          }),
          update: async (args: { data: { status: string } }) => {
            leadStatusAfter = args.data.status;
            return {};
          },
        },
        campaignLead: {
          findFirst: async () => ({ id: 'cl-1', campaignId: 'camp-1' }),
          updateMany: async (args: { data: { status: string } }) => {
            campaignLeadStatusAfter = args.data.status;
            return { count: 1 };
          },
          findMany: async () => [{ id: 'cl-1' }],
        },
        conversation: {
          findUnique: async () => null,
          findFirst: async () => null,
          create: async (args: { data: Record<string, unknown> }) => {
            createdConversation = { id: 'conv-1', ...args.data };
            return createdConversation;
          },
        },
        emailJob: {
          updateMany: async () => {
            cancelledJobs += 1;
            return { count: 1 };
          },
        },
        emailEvent: { create: async () => ({ id: 'evt-reply' }) },
        $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
          fn(mockPrisma.client),
      },
    } as unknown as PrismaService;

    const service = new InboxService(
      mockPrisma,
      new InboxSyncProvider(),
      new GmailProviderAdapter(),
      new MicrosoftProviderAdapter(),
    );

    const res1 = await service.ingestInboundMessage(
      'ws-1',
      'acc-1',
      'alex@outbound.com',
      {
        providerMessageId: 'gmail-msg-1',
        providerThreadId: 'gmail-thread-1',
        fromEmail: 'Jordan@Acme.com',
        toEmail: 'alex@outbound.com',
        subject: 'Re: Quick question',
        textBody: 'Happy to chat Tuesday!',
        receivedAt: new Date(),
      },
    );

    assert.deepEqual(res1, { ingested: true, matchedReply: true });
    assert.equal(createdConversation?.isRead, false);
    assert.equal(createdConversation?.campaignId, 'camp-1');
    assert.equal(leadStatusAfter, 'REPLIED');
    assert.equal(campaignLeadStatusAfter, 'REPLIED');
    assert.equal(cancelledJobs, 1);

    // Replay same providerMessageId -> idempotent skip
    const res2 = await service.ingestInboundMessage(
      'ws-1',
      'acc-1',
      'alex@outbound.com',
      {
        providerMessageId: 'gmail-msg-1',
        providerThreadId: 'gmail-thread-1',
        fromEmail: 'Jordan@Acme.com',
        toEmail: 'alex@outbound.com',
        subject: 'Re: Quick question',
        textBody: 'Happy to chat Tuesday!',
        receivedAt: new Date(),
      },
    );
    assert.deepEqual(res2, { ingested: false, matchedReply: false });
  });

  it('rejects incoming sync for SMTP accounts', async () => {
    const mockPrisma = {
      client: {
        emailAccount: {
          findMany: async () => [{ id: 'acc-smtp', provider: 'SMTP' }],
        },
      },
    } as unknown as PrismaService;

    const service = new InboxService(
      mockPrisma,
      new InboxSyncProvider(),
      new GmailProviderAdapter(),
      new MicrosoftProviderAdapter(),
    );

    await assert.rejects(
      () => service.syncWorkspaceReplies(createActor(), 'acc-smtp'),
      BadRequestException,
    );
  });
});

describe('AnalyticsService aggregation', () => {
  it('distinguishes acceptedByProvider from confirmedDeliveries and aggregates campaigns & accounts', async () => {
    const today = new Date();
    const mockPrisma = {
      client: {
        emailEvent: {
          findMany: async () => [
            {
              type: 'QUEUED',
              occurredAt: today,
              metadata: null,
              emailJob: { campaignId: 'camp-1', emailAccountId: 'acc-1' },
            },
            {
              type: 'ACCEPTED',
              occurredAt: today,
              metadata: null,
              emailJob: { campaignId: 'camp-1', emailAccountId: 'acc-1' },
            },
            {
              type: 'ACCEPTED',
              occurredAt: today,
              metadata: null,
              emailJob: { campaignId: 'camp-1', emailAccountId: 'acc-1' },
            },
            {
              type: 'DELIVERED',
              occurredAt: today,
              metadata: null,
              emailJob: { campaignId: 'camp-1', emailAccountId: 'acc-1' },
            },
            {
              type: 'REPLIED',
              occurredAt: today,
              metadata: { campaignId: 'camp-1' },
              emailJob: null,
            },
            {
              type: 'BOUNCED',
              occurredAt: today,
              metadata: null,
              emailJob: { campaignId: 'camp-1', emailAccountId: 'acc-1' },
            },
          ],
        },
        campaign: {
          findMany: async () => [
            {
              id: 'camp-1',
              name: 'Q1 Founders',
              status: 'ACTIVE',
              _count: { leads: 10 },
            },
          ],
        },
        emailAccount: {
          findMany: async () => [
            {
              id: 'acc-1',
              emailAddress: 'sender@example.com',
              provider: 'GMAIL',
              status: 'ACTIVE',
            },
          ],
        },
        lead: {
          count: async () => 1,
        },
      },
    } as unknown as PrismaService;

    const service = new AnalyticsService(mockPrisma);
    const dashboard = await service.getDashboard('ws-1', '7D');

    assert.equal(dashboard.dailyActivity.length, 7);
    assert.equal(dashboard.overview.queued, 1);
    assert.equal(dashboard.overview.acceptedByProvider, 2);
    assert.equal(dashboard.overview.confirmedDeliveries, 1);
    assert.equal(dashboard.overview.replied, 1);
    assert.equal(dashboard.overview.bounced, 1);
    assert.equal(dashboard.overview.unsubscribed, 1);
    assert.equal(dashboard.overview.replyRatePercent, 50);
    assert.equal(dashboard.overview.bounceRatePercent, 50);
    assert.equal(dashboard.campaigns[0]?.replied, 1);
    assert.equal(dashboard.sendingAccounts[0]?.acceptedByProvider, 2);
  });
});
