import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { WorkspaceRole } from '@coldreach/shared';

import { PrismaService } from '../../common/prisma/prisma.service.js';
import {
  WORKSPACE_ROLES_KEY,
  type RequestWithWorkspace,
} from './workspace.decorators.js';

@Injectable()
export class WorkspaceMemberGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithWorkspace>();
    const user = request.authUser;
    if (!user) {
      throw new ForbiddenException('Authentication required.');
    }

    const paramWorkspaceId = request.params?.workspaceId;
    const headerWorkspaceId = request.headers?.['x-workspace-id'];
    const workspaceId =
      typeof paramWorkspaceId === 'string' && paramWorkspaceId.length > 0
        ? paramWorkspaceId
        : typeof headerWorkspaceId === 'string' && headerWorkspaceId.length > 0
          ? headerWorkspaceId
          : null;

    if (!workspaceId) {
      throw new BadRequestException('Workspace ID is required.');
    }

    const membership = await this.prisma.client.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: user.id,
        },
      },
      select: {
        id: true,
        workspaceId: true,
        userId: true,
        role: true,
        workspace: {
          select: {
            id: true,
            name: true,
            slug: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You do not have access to this workspace.');
    }

    request.workspaceMembership = {
      id: membership.id,
      workspaceId: membership.workspaceId,
      userId: membership.userId,
      role: membership.role as WorkspaceRole,
      workspace: membership.workspace,
    };

    return true;
  }
}

@Injectable()
export class WorkspaceRolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<WorkspaceRole[]>(
      WORKSPACE_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithWorkspace>();
    const membership = request.workspaceMembership;

    if (!membership || !requiredRoles.includes(membership.role)) {
      throw new ForbiddenException('Insufficient workspace permissions.');
    }

    return true;
  }
}
