import { Module } from '@nestjs/common';

import { EmailAccountModule } from '../email-accounts/email-account.module.js';
import { WorkspaceModule } from '../workspaces/workspace.module.js';
import { InboxSyncProvider } from './inbox-sync.provider.js';
import { InboxController } from './inbox.controller.js';
import { InboxService } from './inbox.service.js';

@Module({
  imports: [WorkspaceModule, EmailAccountModule],
  controllers: [InboxController],
  providers: [InboxService, InboxSyncProvider],
  exports: [InboxService],
})
export class InboxModule {}
