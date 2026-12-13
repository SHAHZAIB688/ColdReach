import { Module } from '@nestjs/common';

import { EmailAccountModule } from '../email-accounts/email-account.module.js';
import { OwnerModule } from '../owner/owner.module.js';
import { InboxSyncProvider } from './inbox-sync.provider.js';
import { InboxController } from './inbox.controller.js';
import { InboxService } from './inbox.service.js';

@Module({
  imports: [OwnerModule, EmailAccountModule],
  controllers: [InboxController],
  providers: [InboxService, InboxSyncProvider],
  exports: [InboxService],
})
export class InboxModule {}
