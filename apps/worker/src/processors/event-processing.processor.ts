import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Prisma } from '@coldreach/database';
import { QUEUE_NAMES, type EmailEventJobPayload } from '@coldreach/shared';
import type { Job } from 'bullmq';

import { PrismaService } from '../common/prisma.service.js';

@Processor(QUEUE_NAMES.EVENT_PROCESSING, { concurrency: 10 })
export class EventProcessingProcessor extends WorkerHost {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<EmailEventJobPayload>): Promise<{ recorded: boolean }> {
    const payload = job.data;

    if (payload.providerEventId) {
      const existing = await this.prisma.client.emailEvent.findUnique({
        where: {
          providerEventId: payload.providerEventId,
        },
        select: { id: true },
      });
      if (existing) {
        return { recorded: false };
      }
    }

    await this.prisma.client.emailEvent.create({
      data: {
        emailJobId: payload.emailJobId ?? null,
        emailMessageId: payload.emailMessageId ?? null,
        providerEventId: payload.providerEventId ?? null,
        type: payload.type,
        occurredAt: new Date(payload.occurredAt),
        ...(payload.metadata
          ? { metadata: payload.metadata as Prisma.InputJsonValue }
          : {}),
      },
    });

    if (
      payload.emailJobId &&
      (payload.type === 'BOUNCED' ||
        payload.type === 'COMPLAINED' ||
        payload.type === 'REPLIED')
    ) {
      const emailJob = await this.prisma.client.emailJob.findUnique({
        where: {
          id: payload.emailJobId,
        },
        select: { toEmail: true, campaignId: true, campaignLeadId: true },
      });

      if (emailJob?.campaignId && emailJob.campaignLeadId) {
        const nextCampaignLeadStatus =
          payload.type === 'REPLIED'
            ? 'REPLIED'
            : payload.type === 'BOUNCED'
              ? 'BOUNCED'
              : 'UNSUBSCRIBED';

        await this.prisma.client.$transaction([
          this.prisma.client.campaignLead.updateMany({
            where: {
              id: emailJob.campaignLeadId,
              campaignId: emailJob.campaignId,
            },
            data: { status: nextCampaignLeadStatus },
          }),
          this.prisma.client.emailJob.updateMany({
            where: {
              campaignId: emailJob.campaignId,
              campaignLeadId: emailJob.campaignLeadId,
              status: { in: ['PENDING', 'SCHEDULED'] },
            },
            data: { status: 'CANCELLED', lastErrorCode: `STOPPED_ON_${payload.type}` },
          }),
        ]);
      }

      if (
        emailJob?.toEmail &&
        (payload.type === 'BOUNCED' || payload.type === 'COMPLAINED')
      ) {
        const email = emailJob.toEmail.toLowerCase();
        await this.prisma.client.$transaction([
          this.prisma.client.suppression.upsert({
            where: {
              email,
            },
            update: {},
            create: {
              email,
              reason: payload.type === 'BOUNCED' ? 'HARD_BOUNCE' : 'COMPLAINT',
              source: 'event-processing',
            },
          }),
          this.prisma.client.lead.updateMany({
            where: { email },
            data: {
              status: payload.type === 'BOUNCED' ? 'BOUNCED' : 'UNSUBSCRIBED',
            },
          }),
        ]);
      }
    }

    return { recorded: true };
  }
}
