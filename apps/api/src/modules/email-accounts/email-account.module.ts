import { Module } from '@nestjs/common';

import { WorkspaceModule } from '../workspaces/workspace.module.js';
import { EmailAccountController } from './email-account.controller.js';
import { EmailAccountService } from './email-account.service.js';
import { GmailProviderAdapter } from './providers/gmail.provider.js';
import { MicrosoftProviderAdapter } from './providers/microsoft.provider.js';
import { SmtpProviderAdapter } from './providers/smtp.provider.js';

@Module({
  imports: [WorkspaceModule],
  controllers: [EmailAccountController],
  providers: [
    EmailAccountService,
    GmailProviderAdapter,
    MicrosoftProviderAdapter,
    SmtpProviderAdapter,
  ],
  exports: [
    EmailAccountService,
    GmailProviderAdapter,
    MicrosoftProviderAdapter,
    SmtpProviderAdapter,
  ],
})
export class EmailAccountModule {}
