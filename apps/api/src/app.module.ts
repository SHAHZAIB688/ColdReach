import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import { PrismaModule } from './common/prisma/prisma.module.js';
import { AnalyticsModule } from './modules/analytics/analytics.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { SessionAuthGuard } from './modules/auth/session-auth.guard.js';
import { CampaignModule } from './modules/campaigns/campaign.module.js';
import { DiscoveryModule } from './modules/discovery/discovery.module.js';
import { EmailAccountModule } from './modules/email-accounts/email-account.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { InboxModule } from './modules/inbox/inbox.module.js';
import { LeadModule } from './modules/leads/lead.module.js';
import { OwnerModule } from './modules/owner/owner.module.js';
import { SendingModule } from './modules/sending/sending.module.js';
import { VerificationModule } from './modules/verification/verification.module.js';

@Module({
  imports: [
    PrismaModule,
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 60,
      },
    ]),
    HealthModule,
    AuthModule,
    OwnerModule,
    LeadModule,
    DiscoveryModule,
    EmailAccountModule,
    SendingModule,
    CampaignModule,
    VerificationModule,
    InboxModule,
    AnalyticsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: SessionAuthGuard,
    },
  ],
})
export class AppModule {}
