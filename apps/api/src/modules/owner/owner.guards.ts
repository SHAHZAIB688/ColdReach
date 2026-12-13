import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { PrismaService } from '../../common/prisma/prisma.service.js';
import type { RequestWithOwner } from './owner.decorators.js';

/**
 * Single guard for the personal (single-owner) application.
 *
 * Requires an authenticated session (set by the global `SessionAuthGuard`) and
 * resolves the owner's personal workspace server-side, removing the need for any
 * workspace id in the request (no route params, no `X-Workspace-Id` header).
 */
@Injectable()
export class OwnerAuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithOwner>();
    const user = request.authUser;
    if (!user) {
      throw new ForbiddenException('Authentication required.');
    }

    const membership = await this.prisma.client.workspaceMember.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        workspaceId: true,
        userId: true,
      },
    });

    if (!membership) {
      throw new ForbiddenException('No owner workspace is available for this account.');
    }

    request.ownerContext = {
      id: membership.id,
      workspaceId: membership.workspaceId,
      userId: membership.userId,
    };

    return true;
  }
}
