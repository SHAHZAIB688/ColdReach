import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { AuthUser } from '@coldreach/shared';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export interface AuthenticatedSession {
  id: string;
  userId: string;
  activeWorkspaceId: string | null;
  expiresAt: Date;
}

export interface RequestWithAuth {
  authUser?: AuthUser;
  authSession?: AuthenticatedSession;
  cookies?: Record<string, string | undefined>;
  headers: Record<string, string | string[] | undefined>;
  params: Record<string, string | undefined>;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest<RequestWithAuth>();
    if (!request.authUser) {
      throw new Error('CurrentUser decorator requires an authenticated request.');
    }
    return request.authUser;
  },
);

export const CurrentSession = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedSession => {
    const request = ctx.switchToHttp().getRequest<RequestWithAuth>();
    if (!request.authSession) {
      throw new Error('CurrentSession decorator requires an authenticated request.');
    }
    return request.authSession;
  },
);
