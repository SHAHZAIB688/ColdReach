import { Module } from '@nestjs/common';

import { OwnerModule } from '../owner/owner.module.js';
import { LeadListController } from './lead-list.controller.js';
import { LeadListService } from './lead-list.service.js';
import { LeadController } from './lead.controller.js';
import { LeadService } from './lead.service.js';

@Module({
  imports: [OwnerModule],
  controllers: [LeadController, LeadListController],
  providers: [LeadService, LeadListService],
  exports: [LeadService, LeadListService],
})
export class LeadModule {}
