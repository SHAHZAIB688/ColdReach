import { Global, Module } from '@nestjs/common';

import { WorkspaceModule } from '../workspaces/workspace.module.js';
import { BillingWebhookController } from './billing-webhook.controller.js';
import { BillingController } from './billing.controller.js';
import { BillingService } from './billing.service.js';
import { EntitlementService } from './entitlement.service.js';
import { StripeBillingProvider } from './stripe-billing.provider.js';

@Global()
@Module({
  imports: [WorkspaceModule],
  controllers: [BillingController, BillingWebhookController],
  providers: [BillingService, EntitlementService, StripeBillingProvider],
  exports: [BillingService, EntitlementService, StripeBillingProvider],
})
export class BillingModule {}
