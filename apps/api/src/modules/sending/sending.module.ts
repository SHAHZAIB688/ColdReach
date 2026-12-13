import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '@coldreach/shared';

import { env } from '../../config/env.js';
import { OwnerModule } from '../owner/owner.module.js';
import { SendingController } from './sending.controller.js';
import { SendingService } from './sending.service.js';

function getRedisConnectionOptions(redisUrl: string) {
  const url = new URL(redisUrl);
  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 6379,
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
    maxRetriesPerRequest: null as null,
  };
}

@Module({
  imports: [
    OwnerModule,
    BullModule.forRoot({
      connection: getRedisConnectionOptions(env.REDIS_URL),
    }),
    BullModule.registerQueue(
      { name: QUEUE_NAMES.EMAIL_SENDING },
      { name: QUEUE_NAMES.SCHEDULED_EMAILS },
      { name: QUEUE_NAMES.EMAIL_VERIFICATION },
      { name: QUEUE_NAMES.REPLY_SYNC },
      { name: QUEUE_NAMES.EVENT_PROCESSING },
      { name: QUEUE_NAMES.EMAIL_DEAD_LETTER },
      { name: QUEUE_NAMES.LEAD_DISCOVERY },
    ),
  ],
  controllers: [SendingController],
  providers: [SendingService],
  exports: [SendingService, BullModule],
})
export class SendingModule {}
