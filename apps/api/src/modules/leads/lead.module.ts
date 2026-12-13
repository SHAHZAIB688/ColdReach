import { Module } from '@nestjs/common';

import { WorkspaceModule } from '../workspaces/workspace.module.js';
import { LeadListController } from './lead-list.controller.js';
import { LeadListService } from './lead-list.service.js';
import { LeadController } from './lead.controller.js';
import { LeadService } from './lead.service.js';

@Module({
  imports: [WorkspaceModule],
  controllers: [LeadController, LeadListController],
  providers: [LeadService, LeadListService],
  exports: [LeadService, LeadListService],
})
export class LeadModule {}
