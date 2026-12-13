import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { RequestWithAuth } from '../auth/auth.decorators.js';

/**
 * Server-side owner context for the single-owner deployment model.
 *
 * The application is no longer multi-tenant: there is exactly one owner account.
 * `OwnerAuthGuard` resolves the owner's personal workspace internally and exposes
 * it through this context. The `workspaceId`/`id` fields are an internal
 * implementation detail kept temporarily while the database still carries the
 * legacy workspace relationships (Phase B will remove them).
 */
export interface OwnerContext {
  /** Internal workspace-member id (temporary, used for audit attribution). */
  id: string;
  /** Internal personal workspace id (temporary; resolved server-side). */
  workspaceId: string;
  /** The owning user id. */
  userId: string;
}

export interface RequestWithOwner extends RequestWithAuth {
  ownerContext?: OwnerContext;
}

export const CurrentOwner = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): OwnerContext => {
    const request = ctx.switchToHttp().getRequest<RequestWithOwner>();
    if (!request.ownerContext) {
      throw new Error('CurrentOwner decorator requires OwnerAuthGuard.');
    }
    return request.ownerContext;
  },
);
