import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '@coldreach/shared';

import { PrismaService } from './common/prisma.service.js';
import { env } from './config/env.js';
import { EmailSendingProcessor } from './processors/email-sending.processor.js';
import { EmailVerificationProcessor } from './processors/email-verification.processor.js';
import { EventProcessingProcessor } from './processors/event-processing.processor.js';
import { LeadDiscoveryProcessor } from './processors/lead-discovery.processor.js';
import { ReplySyncProcessor } from './processors/reply-sync.processor.js';
import { ScheduledEmailsProcessor } from './processors/scheduled-emails.processor.js';
import { OverpassProvider } from './discovery/overpass.provider.js';
import { ProviderDispatcherService } from './sending/provider-dispatcher.service.js';
import { SendingPolicyService } from './sending/sending-policy.service.js';
import { DnsEmailVerifierService } from './verification/dns-email-verifier.service.js';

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
  providers: [
    PrismaService,
    SendingPolicyService,
    ProviderDispatcherService,
    DnsEmailVerifierService,
    EmailSendingProcessor,
    ScheduledEmailsProcessor,
    EmailVerificationProcessor,
    ReplySyncProcessor,
    EventProcessingProcessor,
    OverpassProvider,
    LeadDiscoveryProcessor,
  ],
})
export class WorkerModule {}
