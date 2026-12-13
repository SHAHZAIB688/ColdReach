import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { hashOpaqueToken } from '../../common/crypto/token.util.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { env } from '../../config/env.js';
import { IS_PUBLIC_KEY, type RequestWithAuth } from './auth.decorators.js';

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const rawToken = request.cookies?.[env.SESSION_COOKIE_NAME];

    if (!rawToken || typeof rawToken !== 'string') {
      throw new UnauthorizedException('Authentication required.');
    }

    const tokenHash = hashOpaqueToken(rawToken);
    const session = await this.prisma.client.session.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        activeWorkspaceId: true,
        expiresAt: true,
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            emailVerifiedAt: true,
            isPlatformAdmin: true,
            isSuspended: true,
            createdAt: true,
          },
        },
      },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid or expired session.');
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await this.prisma.client.session.deleteMany({ where: { id: session.id } });
      throw new UnauthorizedException('Session has expired.');
    }

    if (session.user.isSuspended) {
      throw new UnauthorizedException('This user account has been suspended.');
    }

    request.authUser = {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      emailVerifiedAt: session.user.emailVerifiedAt
        ? session.user.emailVerifiedAt.toISOString()
        : null,
      isPlatformAdmin: session.user.isPlatformAdmin,
      createdAt: session.user.createdAt.toISOString(),
    };
    request.authSession = {
      id: session.id,
      userId: session.userId,
      activeWorkspaceId: session.activeWorkspaceId,
      expiresAt: session.expiresAt,
    };

    return true;
  }
}
