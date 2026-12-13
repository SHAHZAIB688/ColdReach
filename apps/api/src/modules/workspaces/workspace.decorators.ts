import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { WorkspaceRole } from '@coldreach/shared';

import type { RequestWithAuth } from '../auth/auth.decorators.js';

export const WORKSPACE_ROLES_KEY = 'workspaceRoles';
export const WorkspaceRoles = (...roles: WorkspaceRole[]) =>
  SetMetadata(WORKSPACE_ROLES_KEY, roles);

export interface WorkspaceMembershipContext {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  workspace: {
    id: string;
    name: string;
    slug: string;
    createdAt: Date;
    updatedAt: Date;
  };
}

export interface RequestWithWorkspace extends RequestWithAuth {
  workspaceMembership?: WorkspaceMembershipContext;
}

export const CurrentMembership = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): WorkspaceMembershipContext => {
    const request = ctx.switchToHttp().getRequest<RequestWithWorkspace>();
    if (!request.workspaceMembership) {
      throw new Error('CurrentMembership decorator requires WorkspaceMemberGuard.');
    }
    return request.workspaceMembership;
  },
);
