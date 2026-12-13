import { Module } from '@nestjs/common';

import { InvitationController } from './invitation.controller.js';
import { WorkspaceController } from './workspace.controller.js';
import { WorkspaceMemberGuard, WorkspaceRolesGuard } from './workspace.guards.js';
import { WorkspaceService } from './workspace.service.js';

@Module({
  controllers: [WorkspaceController, InvitationController],
  providers: [WorkspaceService, WorkspaceMemberGuard, WorkspaceRolesGuard],
  exports: [WorkspaceService, WorkspaceMemberGuard, WorkspaceRolesGuard],
})
export class WorkspaceModule {}
