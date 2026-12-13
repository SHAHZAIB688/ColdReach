import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import {
  QUEUE_NAMES,
  type EmailSendJobPayload,
  type ScheduledEmailJobPayload,
} from '@coldreach/shared';
import type { Job, Queue } from 'bullmq';

import { PrismaService } from '../common/prisma.service.js';

@Processor(QUEUE_NAMES.SCHEDULED_EMAILS, { concurrency: 5 })
export class ScheduledEmailsProcessor extends WorkerHost {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(QUEUE_NAMES.EMAIL_SENDING)
    private readonly emailSendingQueue: Queue<EmailSendJobPayload>,
  ) {
    super();
  }

  async process(job: Job<ScheduledEmailJobPayload>): Promise<{ dispatched: boolean }> {
    const record = await this.prisma.client.emailJob.findUnique({
      where: {
        id_workspaceId: {
          id: job.data.emailJobId,
          workspaceId: job.data.workspaceId,
        },
      },
    });

    if (
      !record ||
      record.status !== 'SCHEDULED' ||
      !record.emailAccountId ||
      !record.toEmail ||
      !record.subject ||
      !record.textBody
    ) {
      return { dispatched: false };
    }

    await this.prisma.client.emailJob.update({
      where: {
        id_workspaceId: { id: record.id, workspaceId: record.workspaceId },
      },
      data: { status: 'PENDING' },
    });

    await this.emailSendingQueue.add(
      'send-email',
      {
        emailJobId: record.id,
        workspaceId: record.workspaceId,
        emailAccountId: record.emailAccountId,
        idempotencyKey: record.idempotencyKey,
        toEmail: record.toEmail,
        subject: record.subject,
        textBody: record.textBody,
        ...(record.htmlBody ? { htmlBody: record.htmlBody } : {}),
      },
      {
        jobId: `${record.workspaceId}:${record.idempotencyKey}`,
        attempts: 5,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
      },
    );

    return { dispatched: true };
  }
}
