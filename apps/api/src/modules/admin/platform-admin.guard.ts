import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { PrismaService } from '../../common/prisma/prisma.service.js';
import type { RequestWithAuth } from '../auth/auth.decorators.js';

@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const authUser = request.authUser;
    if (!authUser) {
      throw new ForbiddenException('Authentication required.');
    }

    const user = await this.prisma.client.user.findUnique({
      where: { id: authUser.id },
      select: { isPlatformAdmin: true, isSuspended: true },
    });

    if (!user || user.isSuspended || !user.isPlatformAdmin) {
      throw new ForbiddenException('Platform administrator access required.');
    }

    return true;
  }
}
