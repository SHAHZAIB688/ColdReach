process.env.NODE_ENV ??= 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/coldreach_test';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  DeadLetterJobPayload,
  EmailSendJobPayload,
  ScheduledEmailJobPayload,
} from '@coldreach/shared';
import type { Job, Queue } from 'bullmq';

import {
  encryptJsonCredential,
  resolveEncryptionKey,
} from '../common/credential-cipher.js';
import type { PrismaService } from '../common/prisma.service.js';
import { EmailSendingProcessor } from '../processors/email-sending.processor.js';
import { ScheduledEmailsProcessor } from '../processors/scheduled-emails.processor.js';
import {
  ProviderDispatcherService,
  WorkerProviderError,
} from '../sending/provider-dispatcher.service.js';
import { SendingPolicyService } from '../sending/sending-policy.service.js';

function createEncryptedSmtpAccount(overrides: Record<string, unknown> = {}) {
  const key = resolveEncryptionKey(undefined, 'test');
  const encrypted = encryptJsonCredential(
    {
      kind: 'smtp',
      host: 'smtp.example.com',
      port: 587,
      username: 'sender@example.com',
      password: 'app-password',
      tlsMode: 'STARTTLS',
    },
    key,
  );
  return {
    id: 'acc-1',
    workspaceId: 'ws-1',
    provider: 'SMTP',
    emailAddress: 'sender@example.com',
    displayName: 'Sender',
    status: 'ACTIVE',
    isPaused: false,
    dailySendLimit: 50,
    hourlySendLimit: 15,
    sendingWindowStart: 0,
    sendingWindowEnd: 0, // 24h open
    sendingTimezone: 'UTC',
    credentialsCiphertext: encrypted.ciphertext,
    credentialsNonce: encrypted.nonce,
    ...overrides,
  };
}

describe('SendingPolicyService timezone windows and backoff', () => {
  it('evaluates timezone-aware sending windows and computes backoff with jitter', () => {
    const policy = new SendingPolicyService({} as PrismaService);

    // 2026-12-13T15:00:00Z = 10:00 AM in America/New_York (EST, UTC-5)
    const dt = new Date('2026-12-13T15:00:00.000Z');
    assert.equal(policy.isWithinSendingWindow(dt, 9, 17, 'America/New_York'), true);
    assert.equal(policy.isWithinSendingWindow(dt, 11, 17, 'America/New_York'), false);
    assert.equal(policy.isWithinSendingWindow(dt, 22, 6, 'UTC'), false);
    assert.equal(
      policy.isWithinSendingWindow(new Date('2026-12-13T23:00:00.000Z'), 22, 6, 'UTC'),
      true,
    );

    const backoff1 = policy.computeBackoffWithJitterMs(1, undefined, () => 0.5);
    const backoff2 = policy.computeBackoffWithJitterMs(2, undefined, () => 0.5);
    assert.ok(backoff1 >= 5000 && backoff1 <= 6250);
    assert.ok(backoff2 >= 10000 && backoff2 <= 12500);

    const retryAfter = policy.computeBackoffWithJitterMs(1, 30, () => 0.5);
    assert.ok(retryAfter >= 30000 && retryAfter <= 33000);
  });
});

describe('EmailSendingProcessor concurrency, idempotency, retries, safety, recovery', () => {
  it('prevents duplicate sends via idempotency and records ACCEPTED (not DELIVERED)', async () => {
    let providerSendCount = 0;
    const recordedEvents: string[] = [];
    const jobState = {
      id: 'job-1',
      workspaceId: 'ws-1',
      emailAccountId: 'acc-1',
      idempotencyKey: 'idem-1',
      status: 'PENDING',
      attemptCount: 0,
    };
    const account = createEncryptedSmtpAccount();

    const mockPrisma = {
      client: {
        emailJob: {
          findUnique: async () => ({ ...jobState }),
          update: async (args: { data: Record<string, unknown> }) => {
            Object.assign(jobState, args.data);
            return jobState;
          },
          count: async () => 0,
        },
        emailEvent: {
          create: async (args: { data: { type: string } }) => {
            recordedEvents.push(args.data.type);
            return { id: `evt-${recordedEvents.length}` };
          },
        },
        suppression: { findUnique: async () => null },
        lead: { findUnique: async () => null },
        emailAccount: { findUnique: async () => account },
        $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
      },
    } as unknown as PrismaService;

    const policy = new SendingPolicyService(mockPrisma);
    const dispatcher = new ProviderDispatcherService(mockPrisma, {
      customDelegate: async () => {
        providerSendCount += 1;
        return {
          providerMessageId: 'msg-123',
          acceptedAt: new Date().toISOString(),
        };
      },
    });
    const deadLetterQueue = { add: async () => ({}) } as unknown as Queue<DeadLetterJobPayload>;
    const processor = new EmailSendingProcessor(
      mockPrisma,
      policy,
      dispatcher,
      deadLetterQueue,
    );

    const payload: EmailSendJobPayload = {
      emailJobId: 'job-1',
      workspaceId: 'ws-1',
      emailAccountId: 'acc-1',
      idempotencyKey: 'idem-1',
      toEmail: 'lead@example.com',
      subject: 'Hello',
      textBody: 'Body',
    };

    // First send succeeds
    const first = await processor.handleSendJob(payload, 1);
    assert.equal(first.status, 'SENT');
    assert.equal(providerSendCount, 1);
    assert.deepEqual(recordedEvents, ['PROCESSING', 'ACCEPTED']);
    assert.ok(!recordedEvents.includes('DELIVERED'));

    // Concurrent/duplicate replays skip without calling provider again
    const replays = await Promise.all(
      Array.from({ length: 5 }).map(() => processor.handleSendJob(payload, 1)),
    );
    assert.ok(replays.every((r) => r.status === 'SKIPPED_IDEMPOTENT'));
    assert.equal(providerSendCount, 1);
  });

  it('retries transient errors and dead-letters permanent/exhausted errors', async () => {
    const deadLetters: DeadLetterJobPayload[] = [];
    const jobState = {
      id: 'job-2',
      workspaceId: 'ws-1',
      emailAccountId: 'acc-1',
      idempotencyKey: 'idem-2',
      status: 'PROCESSING', // Simulates crashed worker recovery!
      attemptCount: 1,
      deadLetteredAt: null as Date | null,
    };
    const account = createEncryptedSmtpAccount();
    let mode: 'transient' | 'revoked' = 'transient';

    const mockPrisma = {
      client: {
        emailJob: {
          findUnique: async () => ({ ...jobState }),
          update: async (args: { data: Record<string, unknown> }) => {
            Object.assign(jobState, args.data);
            return jobState;
          },
          count: async () => 0,
        },
        emailEvent: { create: async () => ({ id: 'evt' }) },
        suppression: { findUnique: async () => null },
        lead: { findUnique: async () => null },
        emailAccount: {
          findUnique: async () => account,
          update: async (args: { data: Record<string, unknown> }) => {
            Object.assign(account, args.data);
            return account;
          },
        },
        $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
      },
    } as unknown as PrismaService;

    const policy = new SendingPolicyService(mockPrisma);
    const dispatcher = new ProviderDispatcherService(mockPrisma, {
      customDelegate: async () => {
        if (mode === 'transient') {
          throw new WorkerProviderError('RATE_LIMITED', '429 Too Many Requests', {
            retryable: true,
            retryAfterSeconds: 12,
          });
        }
        throw new WorkerProviderError('AUTH_REVOKED', 'Token revoked', {
          retryable: false,
        });
      },
    });
    const deadLetterQueue = {
      add: async (_name: string, data: DeadLetterJobPayload) => {
        deadLetters.push(data);
        return {};
      },
    } as unknown as Queue<DeadLetterJobPayload>;

    const processor = new EmailSendingProcessor(
      mockPrisma,
      policy,
      dispatcher,
      deadLetterQueue,
    );

    const payload: EmailSendJobPayload = {
      emailJobId: 'job-2',
      workspaceId: 'ws-1',
      emailAccountId: 'acc-1',
      idempotencyKey: 'idem-2',
      toEmail: 'lead@example.com',
      subject: 'Hello',
      textBody: 'Body',
    };

    // Attempt 1 (recovered from PROCESSING): transient -> RETRY with >= 12s delay
    const retryOutcome = await processor.handleSendJob(payload, 1);
    assert.equal(retryOutcome.status, 'RETRY');
    assert.ok((retryOutcome.delayMs ?? 0) >= 12_000);

    // Attempt 2: AUTH_REVOKED -> DEAD_LETTERED & account marked ERROR
    mode = 'revoked';
    const dlqOutcome = await processor.handleSendJob(payload, 2);
    assert.equal(dlqOutcome.status, 'DEAD_LETTERED');
    assert.equal(dlqOutcome.errorCode, 'AUTH_REVOKED');
    assert.equal(account.status, 'ERROR');
    assert.equal(deadLetters.length, 1);
    assert.ok(jobState.deadLetteredAt instanceof Date);
  });

  it('blocks suppressed recipients and applies backpressure when hourly quota is reached', async () => {
    let sendCalled = false;
    let suppressed = true;
    let hourlySentCount = 15;
    const deadLetters: DeadLetterJobPayload[] = [];

    const jobState = {
      id: 'job-3',
      workspaceId: 'ws-1',
      emailAccountId: 'acc-1',
      idempotencyKey: 'idem-3',
      status: 'PENDING',
    };
    const account = createEncryptedSmtpAccount({ hourlySendLimit: 15 });

    const mockPrisma = {
      client: {
        emailJob: {
          findUnique: async () => ({ ...jobState }),
          update: async (args: { data: Record<string, unknown> }) => {
            Object.assign(jobState, args.data);
            return jobState;
          },
          count: async () => hourlySentCount,
        },
        emailEvent: { create: async () => ({ id: 'evt' }) },
        suppression: {
          findUnique: async () => (suppressed ? { reason: 'UNSUBSCRIBED' } : null),
        },
        lead: { findUnique: async () => null },
        emailAccount: { findUnique: async () => account },
        $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
      },
    } as unknown as PrismaService;

    const processor = new EmailSendingProcessor(
      mockPrisma,
      new SendingPolicyService(mockPrisma),
      new ProviderDispatcherService(mockPrisma, {
        customDelegate: async () => {
          sendCalled = true;
          return { providerMessageId: 'x', acceptedAt: new Date().toISOString() };
        },
      }),
      {
        add: async (_n: string, d: DeadLetterJobPayload) => {
          deadLetters.push(d);
          return {};
        },
      } as unknown as Queue<DeadLetterJobPayload>,
    );

    const payload: EmailSendJobPayload = {
      emailJobId: 'job-3',
      workspaceId: 'ws-1',
      emailAccountId: 'acc-1',
      idempotencyKey: 'idem-3',
      toEmail: 'suppressed@example.com',
      subject: 'Hello',
      textBody: 'Body',
    };

    const blocked = await processor.handleSendJob(payload, 1);
    assert.equal(blocked.status, 'DEAD_LETTERED');
    assert.equal(blocked.errorCode, 'RECIPIENT_SUPPRESSED');
    assert.equal(sendCalled, false);

    // Unsuppressed, but hourly limit reached -> DELAYED backpressure
    suppressed = false;
    jobState.status = 'PENDING';
    hourlySentCount = 15;
    const delayed = await processor.handleSendJob(payload, 1);
    assert.equal(delayed.status, 'DELAYED');
    assert.equal(delayed.errorCode, 'HOURLY_LIMIT_REACHED');
    assert.equal(sendCalled, false);
  });

  it('dispatches scheduled emails to email-sending queue when due', async () => {
    const dispatched: EmailSendJobPayload[] = [];
    const jobState = {
      id: 'job-sched-1',
      workspaceId: 'ws-1',
      emailAccountId: 'acc-1',
      toEmail: 'lead@example.com',
      subject: 'Scheduled',
      textBody: 'Hello later',
      htmlBody: null,
      idempotencyKey: 'idem-sched-1',
      status: 'SCHEDULED',
    };

    const mockPrisma = {
      client: {
        emailJob: {
          findUnique: async () => ({ ...jobState }),
          update: async (args: { data: Record<string, unknown> }) => {
            Object.assign(jobState, args.data);
            return jobState;
          },
        },
      },
    } as unknown as PrismaService;

    const processor = new ScheduledEmailsProcessor(mockPrisma, {
      add: async (_name: string, data: EmailSendJobPayload) => {
        dispatched.push(data);
        return {};
      },
    } as unknown as Queue<EmailSendJobPayload>);

    const res = await processor.process({
      data: {
        emailJobId: 'job-sched-1',
        workspaceId: 'ws-1',
        scheduledAt: new Date().toISOString(),
      },
    } as Job<{ emailJobId: string; workspaceId: string; scheduledAt: string }>);

    assert.equal(res.dispatched, true);
    assert.equal(jobState.status, 'PENDING');
    assert.equal(dispatched.length, 1);
    assert.equal(dispatched[0]?.idempotencyKey, 'idem-sched-1');
  });

  it('advances campaign sequence from step 1 to step 2 and stops when lead has replied', async () => {
    const scheduledFollowups: ScheduledEmailJobPayload[] = [];
    const createdJobs: Array<Record<string, unknown>> = [];
    let campaignLeadStatus = 'ACTIVE';

    const jobState = {
      id: 'job-seq-1',
      workspaceId: 'ws-1',
      campaignId: 'camp-1',
      campaignLeadId: 'cl-1',
      emailAccountId: 'acc-1',
      sequenceStepId: 'step-1',
      idempotencyKey: 'campaign:camp-1:lead:lead-1:step:step-1',
      status: 'PENDING',
    };

    const account = createEncryptedSmtpAccount();
    const mockPrisma = {
      client: {
        emailJob: {
          findUnique: async (args: { where: { workspaceId_idempotencyKey?: { idempotencyKey: string } } }) => {
            if (args.where.workspaceId_idempotencyKey?.idempotencyKey.includes('step-2')) {
              return null;
            }
            return { ...jobState };
          },
          update: async (args: { data: Record<string, unknown> }) => {
            Object.assign(jobState, args.data);
            return jobState;
          },
          create: async (args: { data: Record<string, unknown> }) => {
            const created = { id: `job-${createdJobs.length + 2}`, ...args.data };
            createdJobs.push(created);
            return created;
          },
          count: async () => 0,
        },
        campaign: {
          findUnique: async () => ({
            id: 'camp-1',
            status: 'ACTIVE',
            sendingWindowStart: 0,
            sendingWindowEnd: 0,
            sendingTimezone: 'UTC',
          }),
        },
        campaignLead: {
          findUnique: async () => ({
            id: 'cl-1',
            status: campaignLeadStatus,
            leadId: 'lead-1',
            lead: {
              id: 'lead-1',
              email: 'alex@example.com',
              firstName: 'Alex',
              lastName: 'Rivera',
              companyName: 'Acme',
              jobTitle: 'VP',
              website: null,
              country: null,
              customFields: null,
            },
          }),
          update: async () => ({}),
        },
        sequenceStep: {
          findUnique: async () => ({ position: 1, sequenceId: 'seq-1' }),
          findFirst: async () => ({
            id: 'step-2',
            position: 2,
            delayDays: 3,
            subject: 'Follow-up for {{firstName}}',
            bodyText: 'Checking in at {{company}}',
            bodyHtml: null,
            enabled: true,
          }),
        },
        emailEvent: { create: async () => ({ id: 'evt' }) },
        suppression: { findUnique: async () => null },
        lead: { findUnique: async () => null },
        emailAccount: { findUnique: async () => account },
        $transaction: async (fnOrOps: unknown) => {
          if (typeof fnOrOps === 'function') {
            return (fnOrOps as (tx: unknown) => Promise<unknown>)(mockPrisma.client);
          }
          return Promise.all(fnOrOps as Promise<unknown>[]);
        },
      },
    } as unknown as PrismaService;

    const processor = new EmailSendingProcessor(
      mockPrisma,
      new SendingPolicyService(mockPrisma),
      new ProviderDispatcherService(mockPrisma, {
        customDelegate: async () => ({
          providerMessageId: 'msg-step-1',
          acceptedAt: new Date().toISOString(),
        }),
      }),
      { add: async () => ({}) } as unknown as Queue<DeadLetterJobPayload>,
      {
        add: async (_n: string, data: ScheduledEmailJobPayload) => {
          scheduledFollowups.push(data);
          return {};
        },
      } as unknown as Queue<ScheduledEmailJobPayload>,
    );

    const payload: EmailSendJobPayload = {
      emailJobId: 'job-seq-1',
      workspaceId: 'ws-1',
      emailAccountId: 'acc-1',
      idempotencyKey: 'campaign:camp-1:lead:lead-1:step:step-1',
      toEmail: 'alex@example.com',
      subject: 'Initial',
      textBody: 'Hello',
    };

    const step1Result = await processor.handleSendJob(payload, 1);
    assert.equal(step1Result.status, 'SENT');
    assert.equal(scheduledFollowups.length, 1);
    assert.equal(createdJobs[0]?.subject, 'Follow-up for Alex');
    assert.equal(createdJobs[0]?.textBody, 'Checking in at Acme');

    // Now simulate lead replied before step 2 fires
    campaignLeadStatus = 'REPLIED';
    jobState.status = 'PENDING';
    const stoppedResult = await processor.handleSendJob(payload, 1);
    assert.equal(stoppedResult.status, 'SKIPPED_IDEMPOTENT');
    assert.equal(jobState.status, 'CANCELLED');
  });
});
