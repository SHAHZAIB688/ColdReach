import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { QUEUE_NAMES, type ReplySyncJobPayload } from '@coldreach/shared';
import type { Job } from 'bullmq';

import { PrismaService } from '../common/prisma.service.js';

@Processor(QUEUE_NAMES.REPLY_SYNC, { concurrency: 5 })
export class ReplySyncProcessor extends WorkerHost {
  private readonly logger = new Logger(ReplySyncProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<ReplySyncJobPayload>): Promise<{ synced: boolean }> {
    const account = await this.prisma.client.emailAccount.findUnique({
      where: {
        id_workspaceId: {
          id: job.data.emailAccountId,
          workspaceId: job.data.workspaceId,
        },
      },
      select: { id: true, status: true, provider: true },
    });

    if (!account || account.status !== 'ACTIVE') {
      return { synced: false };
    }

    this.logger.debug(
      `Reply sync checked for ${account.provider} account ${account.id}`,
    );

    await this.prisma.client.emailAccount.update({
      where: {
        id_workspaceId: {
          id: account.id,
          workspaceId: job.data.workspaceId,
        },
      },
      data: { lastCheckedAt: new Date() },
    });

    return { synced: true };
  }
}
