import { Module } from '@nestjs/common';

import { OwnerModule } from '../owner/owner.module.js';
import { EmailAccountController } from './email-account.controller.js';
import { EmailAccountService } from './email-account.service.js';
import { GmailProviderAdapter } from './providers/gmail.provider.js';
import { MicrosoftProviderAdapter } from './providers/microsoft.provider.js';
import { SmtpProviderAdapter } from './providers/smtp.provider.js';

@Module({
  imports: [OwnerModule],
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
