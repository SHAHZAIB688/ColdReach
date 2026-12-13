import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import {
  QUEUE_NAMES,
  type DeadLetterJobPayload,
  type EmailProvider,
  type EmailSendJobPayload,
  type ScheduledEmailJobPayload,
} from '@coldreach/shared';
import { DelayedError, UnrecoverableError, type Job, type Queue } from 'bullmq';
import { z } from 'zod';

import { PrismaService } from '../common/prisma.service.js';
import { renderTemplateForLead } from '../sending/campaign-sequence.util.js';
import {
  ProviderDispatcherService,
  WorkerProviderError,
} from '../sending/provider-dispatcher.service.js';
import { SendingPolicyService } from '../sending/sending-policy.service.js';

const sendJobPayloadSchema = z.object({
  emailJobId: z.string().min(1),
  workspaceId: z.string().min(1),
  emailAccountId: z.string().min(1),
  idempotencyKey: z.string().min(1),
  toEmail: z.string().email(),
  subject: z.string().min(1),
  textBody: z.string().min(1),
  htmlBody: z.string().optional(),
  leadId: z.string().optional(),
});

const MAX_ATTEMPTS = 5;

export interface ProcessSendOutcome {
  status: 'SENT' | 'SKIPPED_IDEMPOTENT' | 'DELAYED' | 'RETRY' | 'DEAD_LETTERED';
  delayMs?: number;
  errorCode?: string;
}

@Processor(QUEUE_NAMES.EMAIL_SENDING, {
  concurrency: 5,
  limiter: { max: 20, duration: 1000 },
})
export class EmailSendingProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailSendingProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: SendingPolicyService,
    private readonly dispatcher: ProviderDispatcherService,
    @InjectQueue(QUEUE_NAMES.EMAIL_DEAD_LETTER)
    private readonly deadLetterQueue: Queue<DeadLetterJobPayload>,
    @InjectQueue(QUEUE_NAMES.SCHEDULED_EMAILS)
    private readonly scheduledEmailsQueue?: Queue<ScheduledEmailJobPayload>,
  ) {
    super();
  }

  async process(job: Job<EmailSendJobPayload>): Promise<ProcessSendOutcome> {
    const outcome = await this.handleSendJob(
      job.data,
      job.attemptsMade + 1,
      async (delayMs) => {
        await job.moveToDelayed(Date.now() + delayMs, job.token);
        throw new DelayedError();
      },
    );

    if (outcome.status === 'RETRY') {
      throw new Error(outcome.errorCode ?? 'TRANSIENT_SEND_FAILURE');
    }

    return outcome;
  }

  async handleSendJob(
    rawPayload: unknown,
    currentAttempt: number,
    onDelay?: (delayMs: number) => Promise<void>,
  ): Promise<ProcessSendOutcome> {
    const parsed = sendJobPayloadSchema.safeParse(rawPayload);
    if (!parsed.success) {
      throw new UnrecoverableError('Invalid email send job payload.');
    }
    const payload = parsed.data;

    const jobRecord = await this.prisma.client.emailJob.findUnique({
      where: {
        workspaceId_idempotencyKey: {
          workspaceId: payload.workspaceId,
          idempotencyKey: payload.idempotencyKey,
        },
      },
    });

    if (!jobRecord) {
      throw new UnrecoverableError('EmailJob record not found.');
    }

    // Idempotency guard: never send the same job twice.
    if (jobRecord.status === 'SENT' || jobRecord.status === 'CANCELLED') {
      return { status: 'SKIPPED_IDEMPOTENT' };
    }

    // Campaign state & sequence stop guards
    if (jobRecord.campaignId && jobRecord.campaignLeadId) {
      const [campaign, campaignLead] = await Promise.all([
        this.prisma.client.campaign.findUnique({
          where: {
            id_workspaceId: {
              id: jobRecord.campaignId,
              workspaceId: payload.workspaceId,
            },
          },
          select: {
            id: true,
            status: true,
            sendingWindowStart: true,
            sendingWindowEnd: true,
            sendingTimezone: true,
          },
        }),
        this.prisma.client.campaignLead.findUnique({
          where: {
            id_workspaceId_campaignId: {
              id: jobRecord.campaignLeadId,
              workspaceId: payload.workspaceId,
              campaignId: jobRecord.campaignId,
            },
          },
          select: { id: true, status: true, leadId: true },
        }),
      ]);

      if (!campaign || campaign.status === 'PAUSED' || campaign.status === 'ARCHIVED') {
        await this.prisma.client.emailJob.update({
          where: { id_workspaceId: { id: jobRecord.id, workspaceId: payload.workspaceId } },
          data: { status: 'CANCELLED', lastErrorCode: 'CAMPAIGN_PAUSED_OR_ARCHIVED' },
        });
        return { status: 'SKIPPED_IDEMPOTENT' };
      }

      if (
        !campaignLead ||
        ['REPLIED', 'BOUNCED', 'UNSUBSCRIBED', 'COMPLETED'].includes(
          campaignLead.status,
        )
      ) {
        await this.prisma.client.emailJob.update({
          where: { id_workspaceId: { id: jobRecord.id, workspaceId: payload.workspaceId } },
          data: { status: 'CANCELLED', lastErrorCode: 'SEQUENCE_STOPPED' },
        });
        return { status: 'SKIPPED_IDEMPOTENT' };
      }

      if (
        !this.policy.isWithinSendingWindow(
          new Date(),
          campaign.sendingWindowStart,
          campaign.sendingWindowEnd,
          campaign.sendingTimezone,
        )
      ) {
        const delayMs = this.policy.computeNextWindowDelayMs(
          new Date(),
          campaign.sendingWindowStart,
          campaign.sendingWindowEnd,
          campaign.sendingTimezone,
        );
        await this.prisma.client.emailJob.update({
          where: { id_workspaceId: { id: jobRecord.id, workspaceId: payload.workspaceId } },
          data: {
            status: 'SCHEDULED',
            scheduledAt: new Date(Date.now() + delayMs),
            lastErrorCode: 'OUTSIDE_CAMPAIGN_WINDOW',
          },
        });
        if (onDelay) {
          await onDelay(delayMs);
        }
        return { status: 'DELAYED', delayMs, errorCode: 'OUTSIDE_CAMPAIGN_WINDOW' };
      }
    }

    // Mark as PROCESSING and record PROCESSING event.
    await this.prisma.client.$transaction([
      this.prisma.client.emailJob.update({
        where: { id_workspaceId: { id: jobRecord.id, workspaceId: payload.workspaceId } },
        data: {
          status: 'PROCESSING',
          attemptCount: currentAttempt,
        },
      }),
      this.prisma.client.emailEvent.create({
        data: {
          workspaceId: payload.workspaceId,
          emailJobId: jobRecord.id,
          type: 'PROCESSING',
          occurredAt: new Date(),
          metadata: { attempt: currentAttempt },
        },
      }),
    ]);

    // Safety checks: suppression list, unsubscribed, bounced, invalid verification.
    const safety = await this.policy.validateSafetyBeforeSend(
      payload.workspaceId,
      payload.toEmail,
    );
    if (!safety.safe) {
      await this.moveToDeadLetter(
        jobRecord.id,
        payload.workspaceId,
        payload.emailAccountId,
        safety.code,
        safety.reason,
        currentAttempt,
      );
      return { status: 'DEAD_LETTERED', errorCode: safety.code };
    }

    // Fetch connected email account and check sending controls / quotas / health.
    const account = await this.prisma.client.emailAccount.findUnique({
      where: {
        id_workspaceId: {
          id: payload.emailAccountId,
          workspaceId: payload.workspaceId,
        },
      },
    });

    if (!account) {
      await this.moveToDeadLetter(
        jobRecord.id,
        payload.workspaceId,
        payload.emailAccountId,
        'ACCOUNT_NOT_FOUND',
        'Email account no longer exists.',
        currentAttempt,
      );
      return { status: 'DEAD_LETTERED', errorCode: 'ACCOUNT_NOT_FOUND' };
    }

    const eligibility = await this.policy.checkAccountSendingEligibility(account);
    if (!eligibility.allowed) {
      if (eligibility.permanent) {
        await this.moveToDeadLetter(
          jobRecord.id,
          payload.workspaceId,
          account.id,
          eligibility.code,
          eligibility.reason,
          currentAttempt,
        );
        return { status: 'DEAD_LETTERED', errorCode: eligibility.code };
      }

      const delayMs = eligibility.delayMs ?? 60_000;
      await this.prisma.client.emailJob.update({
        where: { id_workspaceId: { id: jobRecord.id, workspaceId: payload.workspaceId } },
        data: {
          status: 'SCHEDULED',
          scheduledAt: new Date(Date.now() + delayMs),
          lastErrorCode: eligibility.code,
          lastErrorMessage: eligibility.reason,
        },
      });

      if (onDelay) {
        await onDelay(delayMs);
      }
      return { status: 'DELAYED', delayMs, errorCode: eligibility.code };
    }

    try {
      const result = await this.dispatcher.send({
        accountId: account.id,
        workspaceId: payload.workspaceId,
        provider: account.provider as EmailProvider,
        fromEmail: account.emailAddress,
        fromName: account.displayName,
        toEmail: payload.toEmail,
        subject: payload.subject,
        textBody: payload.textBody,
        htmlBody: payload.htmlBody ?? null,
        credentialsCiphertext: account.credentialsCiphertext!,
        credentialsNonce: account.credentialsNonce!,
      });

      // Provider accepted the message. Record ACCEPTED (never treat as DELIVERED).
      await this.prisma.client.$transaction([
        this.prisma.client.emailJob.update({
          where: { id_workspaceId: { id: jobRecord.id, workspaceId: payload.workspaceId } },
          data: {
            status: 'SENT',
            processedAt: new Date(result.acceptedAt),
            lastErrorCode: null,
            lastErrorMessage: null,
          },
        }),
        this.prisma.client.emailEvent.create({
          data: {
            workspaceId: payload.workspaceId,
            emailJobId: jobRecord.id,
            providerEventId: result.providerMessageId,
            type: 'ACCEPTED',
            occurredAt: new Date(result.acceptedAt),
            metadata: {
              provider: account.provider,
              providerMessageId: result.providerMessageId,
            },
          },
        }),
      ]);

      if (
        jobRecord.campaignId &&
        jobRecord.campaignLeadId &&
        jobRecord.sequenceStepId
      ) {
        await this.advanceCampaignSequence(
          payload.workspaceId,
          jobRecord.campaignId,
          jobRecord.campaignLeadId,
          jobRecord.sequenceStepId,
          account.id,
        );
      }

      return { status: 'SENT' };
    } catch (error) {
      const providerErr =
        error instanceof WorkerProviderError
          ? error
          : new WorkerProviderError(
              'UNKNOWN',
              error instanceof Error ? error.message : 'Unknown send error.',
              { retryable: true },
            );

      this.logger.warn(
        `Send failed for job ${jobRecord.id} (${providerErr.code}): ${providerErr.message}`,
      );

      if (providerErr.code === 'AUTH_REVOKED') {
        await this.prisma.client.emailAccount.update({
          where: { id_workspaceId: { id: account.id, workspaceId: payload.workspaceId } },
          data: {
            status: 'ERROR',
            lastErrorCode: providerErr.code,
            lastErrorMessage: providerErr.message,
          },
        });
      }

      const canRetry = providerErr.retryable && currentAttempt < MAX_ATTEMPTS;
      if (canRetry) {
        const delayMs = this.policy.computeBackoffWithJitterMs(
          currentAttempt,
          providerErr.retryAfterSeconds,
        );
        await this.prisma.client.$transaction([
          this.prisma.client.emailJob.update({
            where: { id_workspaceId: { id: jobRecord.id, workspaceId: payload.workspaceId } },
            data: {
              status: 'PENDING',
              scheduledAt: new Date(Date.now() + delayMs),
              lastErrorCode: providerErr.code,
              lastErrorMessage: providerErr.message,
            },
          }),
          this.prisma.client.emailEvent.create({
            data: {
              workspaceId: payload.workspaceId,
              emailJobId: jobRecord.id,
              type: 'FAILED',
              occurredAt: new Date(),
              metadata: {
                retryable: true,
                attempt: currentAttempt,
                errorCode: providerErr.code,
              },
            },
          }),
        ]);

        if (onDelay) {
          await onDelay(delayMs);
        }
        return { status: 'RETRY', delayMs, errorCode: providerErr.code };
      }

      await this.moveToDeadLetter(
        jobRecord.id,
        payload.workspaceId,
        account.id,
        providerErr.code,
        providerErr.message,
        currentAttempt,
      );
      return { status: 'DEAD_LETTERED', errorCode: providerErr.code };
    }
  }

  private async advanceCampaignSequence(
    workspaceId: string,
    campaignId: string,
    campaignLeadId: string,
    currentStepId: string,
    emailAccountId: string,
  ): Promise<void> {
    const currentStep = await this.prisma.client.sequenceStep.findUnique({
      where: {
        id_workspaceId_campaignId: {
          id: currentStepId,
          workspaceId,
          campaignId,
        },
      },
      select: { position: true, sequenceId: true },
    });
    if (!currentStep) return;

    const nextStep = await this.prisma.client.sequenceStep.findFirst({
      where: {
        workspaceId,
        campaignId,
        sequenceId: currentStep.sequenceId,
        enabled: true,
        position: { gt: currentStep.position },
      },
      orderBy: { position: 'asc' },
    });

    if (!nextStep) {
      await this.prisma.client.campaignLead.update({
        where: {
          id_workspaceId_campaignId: { id: campaignLeadId, workspaceId, campaignId },
        },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
      return;
    }

    const campaignLead = await this.prisma.client.campaignLead.findUnique({
      where: {
        id_workspaceId_campaignId: { id: campaignLeadId, workspaceId, campaignId },
      },
      include: { lead: true },
    });
    if (!campaignLead) return;

    const idempotencyKey = `campaign:${campaignId}:lead:${campaignLead.leadId}:step:${nextStep.id}`;
    const existingNextJob = await this.prisma.client.emailJob.findUnique({
      where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey } },
      select: { id: true },
    });
    if (existingNextJob) return;

    const delayMs = nextStep.delayDays * 24 * 60 * 60 * 1000;
    const scheduledAt = new Date(Date.now() + delayMs);

    const leadFields = {
      firstName: campaignLead.lead.firstName,
      lastName: campaignLead.lead.lastName,
      companyName: campaignLead.lead.companyName,
      jobTitle: campaignLead.lead.jobTitle,
      email: campaignLead.lead.email,
      website: campaignLead.lead.website,
      country: campaignLead.lead.country,
      customFields:
        (campaignLead.lead.customFields as Record<
          string,
          string | number | boolean | null
        > | null) ?? null,
    };

    const subject = renderTemplateForLead(nextStep.subject, leadFields);
    const textBody = renderTemplateForLead(nextStep.bodyText, leadFields);
    const htmlBody = nextStep.bodyHtml
      ? renderTemplateForLead(nextStep.bodyHtml, leadFields)
      : null;

    const createdJob = await this.prisma.client.$transaction(async (tx) => {
      await tx.campaignLead.update({
        where: {
          id_workspaceId_campaignId: { id: campaignLeadId, workspaceId, campaignId },
        },
        data: { currentStepPosition: nextStep.position },
      });

      const job = await tx.emailJob.create({
        data: {
          workspaceId,
          campaignId,
          campaignLeadId,
          emailAccountId,
          sequenceStepId: nextStep.id,
          toEmail: campaignLead.lead.email,
          subject,
          textBody,
          htmlBody,
          idempotencyKey,
          status: 'SCHEDULED',
          scheduledAt,
        },
      });

      await tx.emailEvent.create({
        data: {
          workspaceId,
          emailJobId: job.id,
          type: 'QUEUED',
          occurredAt: new Date(),
          metadata: { campaignId, sequenceStepId: nextStep.id, delayDays: nextStep.delayDays },
        },
      });

      return job;
    });

    if (this.scheduledEmailsQueue) {
      await this.scheduledEmailsQueue.add(
        'dispatch-scheduled-email',
        {
          emailJobId: createdJob.id,
          workspaceId,
          scheduledAt: scheduledAt.toISOString(),
        },
        {
          jobId: `${workspaceId}:${idempotencyKey}`,
          delay: Math.max(0, delayMs),
          removeOnComplete: 500,
        },
      );
    }
  }

  private async moveToDeadLetter(
    emailJobId: string,
    workspaceId: string,
    emailAccountId: string | null,
    errorCode: string,
    errorMessage: string,
    attemptsMade: number,
  ): Promise<void> {
    const failedAt = new Date();
    await this.prisma.client.$transaction([
      this.prisma.client.emailJob.update({
        where: { id_workspaceId: { id: emailJobId, workspaceId } },
        data: {
          status: 'FAILED',
          deadLetteredAt: failedAt,
          lastErrorCode: errorCode,
          lastErrorMessage: errorMessage,
        },
      }),
      this.prisma.client.emailEvent.create({
        data: {
          workspaceId,
          emailJobId,
          type: 'FAILED',
          occurredAt: failedAt,
          metadata: {
            deadLettered: true,
            errorCode,
            attemptsMade,
          },
        },
      }),
    ]);

    await this.deadLetterQueue.add(
      'dead-letter-email',
      {
        emailJobId,
        workspaceId,
        emailAccountId,
        errorCode,
        errorMessage,
        attemptsMade,
        failedAt: failedAt.toISOString(),
      },
      { removeOnComplete: 1000 },
    );
  }
}
