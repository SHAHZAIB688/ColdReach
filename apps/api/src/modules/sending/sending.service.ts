import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  QUEUE_NAMES,
  type EmailJobItem,
  type EmailJobStatus,
  type EmailSendJobPayload,
  type EmailVerificationJobPayload,
  type ReplySyncJobPayload,
  type ScheduledEmailJobPayload,
} from '@coldreach/shared';
import type { Queue } from 'bullmq';

import { normalizeEmail } from '../../common/crypto/token.util.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import type { OwnerContext } from '../owner/owner.decorators.js';
import type {
  QueueEmailJobDto,
  UpdateSendingControlsDto,
} from './sending.schemas.js';

@Injectable()
export class SendingService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(QUEUE_NAMES.EMAIL_SENDING)
    private readonly emailSendingQueue: Queue<EmailSendJobPayload>,
    @InjectQueue(QUEUE_NAMES.SCHEDULED_EMAILS)
    private readonly scheduledEmailsQueue: Queue<ScheduledEmailJobPayload>,
    @InjectQueue(QUEUE_NAMES.EMAIL_VERIFICATION)
    private readonly verificationQueue: Queue<EmailVerificationJobPayload>,
    @InjectQueue(QUEUE_NAMES.REPLY_SYNC)
    private readonly replySyncQueue: Queue<ReplySyncJobPayload>,
  ) {}

  private mapJob(row: {
    id: string;
    emailAccountId: string | null;
    toEmail: string | null;
    subject: string | null;
    idempotencyKey: string;
    status: string;
    scheduledAt: Date | null;
    processedAt: Date | null;
    deadLetteredAt: Date | null;
    attemptCount: number;
    lastErrorCode: string | null;
    lastErrorMessage: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): EmailJobItem {
    return {
      id: row.id,
      emailAccountId: row.emailAccountId,
      toEmail: row.toEmail,
      subject: row.subject,
      idempotencyKey: row.idempotencyKey,
      status: row.status as EmailJobStatus,
      scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
      processedAt: row.processedAt ? row.processedAt.toISOString() : null,
      deadLetteredAt: row.deadLetteredAt
        ? row.deadLetteredAt.toISOString()
        : null,
      attemptCount: row.attemptCount,
      lastErrorCode: row.lastErrorCode,
      lastErrorMessage: row.lastErrorMessage,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async queueEmail(
    actor: OwnerContext,
    dto: QueueEmailJobDto,
  ): Promise<EmailJobItem> {
    const toEmail = normalizeEmail(dto.toEmail);

    // Idempotency check: return existing job without duplicate queueing.
    const existing = await this.prisma.client.emailJob.findUnique({
      where: {
        idempotencyKey: dto.idempotencyKey,
      },
    });
    if (existing) {
      return this.mapJob(existing);
    }

    const account = await this.prisma.client.emailAccount.findUnique({
      where: {
        id: dto.emailAccountId,
      },
      select: { id: true, status: true },
    });
    if (!account) {
      throw new NotFoundException('Email account not found.');
    }
    if (account.status !== 'ACTIVE') {
      throw new BadRequestException(
        `Email account is ${account.status} and cannot send messages.`,
      );
    }

    // Enforce suppression list before queueing.
    const suppressed = await this.prisma.client.suppression.findUnique({
      where: {
        email: toEmail,
      },
      select: { reason: true },
    });
    if (suppressed) {
      throw new BadRequestException(
        `Recipient ${toEmail} is suppressed (${suppressed.reason}).`,
      );
    }

    // Enforce lead unsubscribe / invalid / bounced status.
    const lead = await this.prisma.client.lead.findUnique({
      where: {
        email: toEmail,
      },
      select: { id: true, status: true, verificationStatus: true },
    });
    if (lead) {
      if (lead.status === 'UNSUBSCRIBED' || lead.status === 'BOUNCED') {
        throw new BadRequestException(
          `Recipient ${toEmail} has lead status ${lead.status}.`,
        );
      }
      if (lead.verificationStatus === 'INVALID') {
        throw new BadRequestException(
          `Recipient ${toEmail} has invalid email verification status.`,
        );
      }
    }

    const scheduledDate = dto.scheduledAt ? new Date(dto.scheduledAt) : null;
    const isScheduledFuture =
      scheduledDate !== null && scheduledDate.getTime() > Date.now() + 1000;

    const jobRecord = await this.prisma.client.$transaction(async (tx) => {
      const created = await tx.emailJob.create({
        data: {
          emailAccountId: account.id,
          toEmail,
          subject: dto.subject,
          textBody: dto.textBody,
          htmlBody: dto.htmlBody ?? null,
          idempotencyKey: dto.idempotencyKey,
          status: isScheduledFuture ? 'SCHEDULED' : 'PENDING',
          scheduledAt: scheduledDate,
        },
      });

      await tx.emailEvent.create({
        data: {
          emailJobId: created.id,
          type: 'QUEUED',
          occurredAt: new Date(),
          metadata: {
            emailAccountId: account.id,
            scheduled: isScheduledFuture,
          },
        },
      });

      return created;
    });

    const jobKey = dto.idempotencyKey;

    if (isScheduledFuture && scheduledDate) {
      const delayMs = Math.max(0, scheduledDate.getTime() - Date.now());
      await this.scheduledEmailsQueue.add(
        'dispatch-scheduled-email',
        {
          emailJobId: jobRecord.id,
          scheduledAt: scheduledDate.toISOString(),
        },
        {
          jobId: jobKey,
          delay: delayMs,
          removeOnComplete: 500,
        },
      );
    } else {
      await this.emailSendingQueue.add(
        'send-email',
        {
          emailJobId: jobRecord.id,
          emailAccountId: account.id,
          idempotencyKey: dto.idempotencyKey,
          toEmail,
          subject: dto.subject,
          textBody: dto.textBody,
          ...(dto.htmlBody ? { htmlBody: dto.htmlBody } : {}),
          ...((dto.leadId ?? lead?.id) ? { leadId: (dto.leadId ?? lead?.id)! } : {}),
        },
        {
          jobId: jobKey,
          attempts: 5,
          backoff: { type: 'exponential', delay: 5000 },
          removeOnComplete: 500,
        },
      );
    }

    return this.mapJob(jobRecord);
  }

  async updateAccountSendingControls(
    actor: OwnerContext,
    accountId: string,
    dto: UpdateSendingControlsDto,
  ) {
    const account = await this.prisma.client.emailAccount.findUnique({
      where: { id: accountId },
      select: { id: true },
    });
    if (!account) {
      throw new NotFoundException('Email account not found.');
    }

    const updated = await this.prisma.client.emailAccount.update({
      where: { id: accountId },
      data: {
        ...(dto.dailySendLimit !== undefined
          ? { dailySendLimit: dto.dailySendLimit }
          : {}),
        ...(dto.hourlySendLimit !== undefined
          ? { hourlySendLimit: dto.hourlySendLimit }
          : {}),
        ...(dto.sendingWindowStart !== undefined
          ? { sendingWindowStart: dto.sendingWindowStart }
          : {}),
        ...(dto.sendingWindowEnd !== undefined
          ? { sendingWindowEnd: dto.sendingWindowEnd }
          : {}),
        ...(dto.sendingTimezone !== undefined
          ? { sendingTimezone: dto.sendingTimezone }
          : {}),
        ...(dto.isPaused !== undefined ? { isPaused: dto.isPaused } : {}),
      },
      select: {
        id: true,
        dailySendLimit: true,
        hourlySendLimit: true,
        sendingWindowStart: true,
        sendingWindowEnd: true,
        sendingTimezone: true,
        isPaused: true,
      },
    });

    return updated;
  }

  async listJobs(
    status?: EmailJobStatus,
  ): Promise<EmailJobItem[]> {
    const jobs = await this.prisma.client.emailJob.findMany({
      where: {
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return jobs.map((j) => this.mapJob(j));
  }

  async listDeadLetterJobs(): Promise<EmailJobItem[]> {
    const jobs = await this.prisma.client.emailJob.findMany({
      where: {
        status: 'FAILED',
        deadLetteredAt: { not: null },
      },
      orderBy: { deadLetteredAt: 'desc' },
      take: 100,
    });
    return jobs.map((j) => this.mapJob(j));
  }

  async retryDeadLetterJob(
    actor: OwnerContext,
    jobId: string,
  ): Promise<EmailJobItem> {
    const job = await this.prisma.client.emailJob.findUnique({
      where: { id: jobId },
    });

    if (!job || !job.emailAccountId || !job.toEmail || !job.subject || !job.textBody) {
      throw new NotFoundException('Retryable email job not found.');
    }

    const updated = await this.prisma.client.emailJob.update({
      where: { id: jobId },
      data: {
        status: 'PENDING',
        deadLetteredAt: null,
        lastErrorCode: null,
        lastErrorMessage: null,
      },
    });

    await this.emailSendingQueue.add(
      'send-email',
      {
        emailJobId: updated.id,
        emailAccountId: job.emailAccountId,
        idempotencyKey: job.idempotencyKey,
        toEmail: job.toEmail,
        subject: job.subject,
        textBody: job.textBody,
        ...(job.htmlBody ? { htmlBody: job.htmlBody } : {}),
      },
      {
        jobId: `${job.idempotencyKey}:retry:${Date.now()}`,
        attempts: 5,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
      },
    );

    return this.mapJob(updated);
  }

  async enqueueLeadVerification(
    leadId: string,
    email: string,
  ): Promise<{ queued: true }> {
    await this.verificationQueue.add(
      'verify-lead-email',
      { leadId, email },
      {
        jobId: `verify:${leadId}`,
        attempts: 3,
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: 500,
      },
    );
    return { queued: true };
  }

  async enqueueReplySync(
    emailAccountId: string,
  ): Promise<{ queued: true }> {
    await this.replySyncQueue.add(
      'sync-replies',
      { emailAccountId },
      {
        jobId: `reply-sync:${emailAccountId}:${Math.floor(Date.now() / 60_000)}`,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 200,
      },
    );
    return { queued: true };
  }
}
