process.env.NODE_ENV ??= 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/coldreach_test';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { EmailSendJobPayload, ScheduledEmailJobPayload } from '@coldreach/shared';
import type { Queue } from 'bullmq';

import type { PrismaService } from '../../../common/prisma/prisma.service.js';
import type { SendingService } from '../../sending/sending.service.js';
import type { WorkspaceMembershipContext } from '../../workspaces/workspace.decorators.js';
import { CampaignService } from '../campaign.service.js';
import { renderPersonalizationTemplate } from '../personalization.util.js';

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

describe('Personalization template rendering', () => {
  it('substitutes variables, handles missing values safely, and escapes HTML', () => {
    const res = renderPersonalizationTemplate(
      'Hi {{firstName}} {{lastName}} at {{company}} ({{jobTitle}}) - {{missingField}}',
      {
        firstName: 'Alex',
        company: 'Acme <Cloud>',
        jobTitle: null,
      },
      { htmlEscape: true },
    );

    assert.equal(
      res.rendered,
      'Hi Alex  at Acme &lt;Cloud&gt; () - ',
    );
    assert.deepEqual(res.missingVariables, ['lastName', 'jobTitle', 'missingField']);

    const withFallback = renderPersonalizationTemplate(
      'Hello {{firstName|there}}',
      { firstName: '' },
    );
    assert.equal(withFallback.rendered, 'Hello there');
    assert.deepEqual(withFallback.missingVariables, []);
  });
});

describe('CampaignService scheduling, launch, pause, and resume', () => {
  it('launches scheduled campaign, skips suppressed/unsubscribed leads, and avoids duplicates', async () => {
    const scheduledQueueCalls: Array<{ data: ScheduledEmailJobPayload; delay: number }> = [];
    const immediateQueueCalls: EmailSendJobPayload[] = [];
    const createdJobs: Array<Record<string, unknown>> = [];

    const futureDate = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const campaignRecord = {
      id: 'camp-1',
      workspaceId: 'ws-1',
      name: 'Q1 Launch',
      status: 'DRAFT',
      leadListId: 'list-1',
      emailAccountId: 'acc-1',
      sendingWindowStart: 8,
      sendingWindowEnd: 18,
      sendingTimezone: 'UTC',
      sendingDays: [1, 2, 3, 4, 5],
      dailyLimit: 50,
      scheduledAt: futureDate,
      startedAt: null as Date | null,
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      leadList: { name: 'Founders' },
      emailAccount: { emailAddress: 'sender@example.com' },
      sequence: {
        id: 'seq-1',
        steps: [
          {
            id: 'step-1',
            position: 1,
            delayDays: 0,
            subject: 'Hi {{firstName}}',
            bodyText: 'Hello {{firstName}} from {{company}}',
            bodyHtml: '<p>Hello {{firstName}}</p>',
            enabled: true,
          },
        ],
      },
      _count: { leads: 1 },
    };

    const mockPrisma = {
      client: {
        campaign: {
          findUnique: async () => campaignRecord,
          update: async (args: { data: Record<string, unknown> }) => {
            Object.assign(campaignRecord, args.data);
            return campaignRecord;
          },
        },
        emailAccount: {
          findUnique: async () => ({ id: 'acc-1', status: 'ACTIVE' }),
        },
        leadListMember: {
          findMany: async () => [
            {
              lead: {
                id: 'lead-1',
                email: 'valid@example.com',
                firstName: 'Jordan',
                lastName: 'Lee',
                companyName: 'Acme',
                jobTitle: 'CEO',
                status: 'NEW',
                verificationStatus: 'VALID',
                website: null,
                country: null,
                customFields: null,
              },
            },
            // Duplicate lead entry in same list result
            {
              lead: {
                id: 'lead-1',
                email: 'valid@example.com',
                firstName: 'Jordan',
                lastName: 'Lee',
                companyName: 'Acme',
                jobTitle: 'CEO',
                status: 'NEW',
                verificationStatus: 'VALID',
                website: null,
                country: null,
                customFields: null,
              },
            },
            // Suppressed lead
            {
              lead: {
                id: 'lead-2',
                email: 'suppressed@example.com',
                firstName: 'Skip',
                lastName: null,
                companyName: null,
                jobTitle: null,
                status: 'NEW',
                verificationStatus: 'VALID',
                website: null,
                country: null,
                customFields: null,
              },
            },
            // Unsubscribed lead
            {
              lead: {
                id: 'lead-3',
                email: 'unsub@example.com',
                firstName: 'Unsub',
                lastName: null,
                companyName: null,
                jobTitle: null,
                status: 'UNSUBSCRIBED',
                verificationStatus: 'VALID',
                website: null,
                country: null,
                customFields: null,
              },
            },
          ],
        },
        suppression: {
          findMany: async () => [{ email: 'suppressed@example.com' }],
        },
        campaignLead: {
          upsert: async () => ({ id: 'cl-1' }),
          count: async () => 0,
        },
        emailJob: {
          findUnique: async () => null,
          create: async (args: { data: Record<string, unknown> }) => {
            const job = { id: `job-${createdJobs.length + 1}`, ...args.data };
            createdJobs.push(job);
            return job;
          },
          count: async () => 0,
        },
        emailEvent: { create: async () => ({ id: 'evt-1' }) },
        $transaction: async (fnOrOps: unknown) => {
          if (typeof fnOrOps === 'function') {
            return (fnOrOps as (tx: unknown) => Promise<unknown>)(mockPrisma.client);
          }
          return Promise.all(fnOrOps as Promise<unknown>[]);
        },
      },
    } as unknown as PrismaService;

    const service = new CampaignService(
      mockPrisma,
      {} as SendingService,
      {
        add: async (_n: string, d: EmailSendJobPayload) => {
          immediateQueueCalls.push(d);
          return {};
        },
      } as unknown as Queue<EmailSendJobPayload>,
      {
        add: async (_n: string, d: ScheduledEmailJobPayload, opts: { delay: number }) => {
          scheduledQueueCalls.push({ data: d, delay: opts.delay });
          return {};
        },
      } as unknown as Queue<ScheduledEmailJobPayload>,
    );

    const result = await service.launchCampaign(createActor(), 'camp-1');
    assert.equal(result.enrolledLeads, 1);
    assert.equal(result.queuedJobs, 1);
    assert.equal(result.skippedSuppressedOrInvalid, 2);
    assert.equal(campaignRecord.status, 'SCHEDULED');
    assert.equal(scheduledQueueCalls.length, 1);
    assert.ok((scheduledQueueCalls[0]?.delay ?? 0) > 60 * 60 * 1000);
    assert.equal(createdJobs[0]?.subject, 'Hi Jordan');
    assert.equal(createdJobs[0]?.textBody, 'Hello Jordan from Acme');
  });

  it('pauses active campaign and resumes un-sent leads without resending SENT steps', async () => {
    const immediateQueueCalls: EmailSendJobPayload[] = [];
    let campaignStatus = 'ACTIVE';
    const job1 = {
      id: 'job-sent',
      status: 'SENT',
      idempotencyKey: 'campaign:camp-1:lead:lead-1:step:step-1',
    };
    const job2 = {
      id: 'job-cancelled',
      status: 'PENDING',
      idempotencyKey: 'campaign:camp-1:lead:lead-2:step:step-1',
    };

    const mockPrisma = {
      client: {
        campaign: {
          findUnique: async () => ({
            id: 'camp-1',
            workspaceId: 'ws-1',
            name: 'Test',
            status: campaignStatus,
            leadListId: 'list-1',
            emailAccountId: 'acc-1',
            sendingWindowStart: 8,
            sendingWindowEnd: 18,
            sendingTimezone: 'UTC',
            sendingDays: [1, 2, 3, 4, 5],
            dailyLimit: 50,
            scheduledAt: null,
            startedAt: new Date(),
            completedAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            leadList: { name: 'List' },
            emailAccount: { emailAddress: 's@example.com' },
            sequence: {
              id: 'seq-1',
              steps: [
                {
                  id: 'step-1',
                  position: 1,
                  delayDays: 0,
                  subject: 'Hi {{firstName}}',
                  bodyText: 'Body',
                  bodyHtml: null,
                  enabled: true,
                },
              ],
            },
            _count: { leads: 2 },
          }),
          update: async (args: { data: { status?: string } }) => {
            if (args.data.status) campaignStatus = args.data.status;
            return {};
          },
        },
        campaignLead: {
          findMany: async () => [
            {
              id: 'cl-1',
              leadId: 'lead-1',
              currentStepPosition: 1,
              lead: { id: 'lead-1', email: 'sent@example.com', status: 'NEW', verificationStatus: 'VALID' },
            },
            {
              id: 'cl-2',
              leadId: 'lead-2',
              currentStepPosition: 1,
              lead: { id: 'lead-2', email: 'pending@example.com', firstName: 'Sam', status: 'NEW', verificationStatus: 'VALID' },
            },
          ],
          count: async () => 0,
        },
        emailJob: {
          updateMany: async () => {
            job2.status = 'CANCELLED';
            return { count: 1 };
          },
          findUnique: async (args: { where: { workspaceId_idempotencyKey: { idempotencyKey: string } } }) => {
            const key = args.where.workspaceId_idempotencyKey.idempotencyKey;
            return key.includes('lead-1') ? job1 : job2;
          },
          update: async () => {
            job2.status = 'PENDING';
            return job2;
          },
          count: async () => 1,
        },
        auditLog: { create: async () => ({ id: 'a1' }) },
        $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
      },
    } as unknown as PrismaService;

    const service = new CampaignService(
      mockPrisma,
      {} as SendingService,
      {
        add: async (_n: string, d: EmailSendJobPayload) => {
          immediateQueueCalls.push(d);
          return {};
        },
      } as unknown as Queue<EmailSendJobPayload>,
      { add: async () => ({}) } as unknown as Queue<ScheduledEmailJobPayload>,
    );

    const paused = await service.pauseCampaign(createActor(), 'camp-1');
    assert.equal(paused.status, 'PAUSED');
    assert.equal(job2.status, 'CANCELLED');

    const resumed = await service.resumeCampaign(createActor(), 'camp-1');
    assert.equal(resumed.status, 'ACTIVE');
    // Only lead-2 should be re-queued; lead-1 already SENT!
    assert.equal(immediateQueueCalls.length, 1);
    assert.equal(immediateQueueCalls[0]?.toEmail, 'pending@example.com');
  });
});
