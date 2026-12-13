process.env.NODE_ENV ??= 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/coldreach_test';

import assert from 'node:assert/strict';
import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, it } from 'node:test';

import {
  hashOpaqueToken,
  hashPassword,
  verifyPassword,
} from '../../../common/crypto/token.util.js';
import type { PrismaService } from '../../../common/prisma/prisma.service.js';
import { WorkspaceMemberGuard } from '../../workspaces/workspace.guards.js';
import { AuthService } from '../auth.service.js';
import { SessionAuthGuard } from '../session-auth.guard.js';

describe('Authentication, Argon2id, and Session Security', () => {
  it('hashes passwords with Argon2id and verifies securely', async () => {
    const hash = await hashPassword('CorrectHorseBatteryStaple!');
    assert.ok(hash.startsWith('$argon2id$'));
    assert.equal(await verifyPassword(hash, 'CorrectHorseBatteryStaple!'), true);
    assert.equal(await verifyPassword(hash, 'wrong-password'), false);
  });

  it('registers user, rejects duplicate email, and revokes sessions on password reset', async () => {
    const usersByEmail = new Map<string, Record<string, unknown>>();
    const sessions = new Map<string, Record<string, unknown>>();
    const resetTokens = new Map<string, Record<string, unknown>>();

    const mockPrisma = {
      client: {
        user: {
          findUnique: async (args: { where: { email?: string; id?: string } }) => {
            if (args.where.email) {
              return usersByEmail.get(args.where.email) ?? null;
            }
            return null;
          },
          create: async (args: { data: Record<string, unknown> }) => {
            const u = {
              id: 'user-1',
              emailVerifiedAt: null,
              createdAt: new Date(),
              ...args.data,
            };
            usersByEmail.set(String(args.data.email), u);
            return u;
          },
          update: async (args: { data: Record<string, unknown> }) => {
            const existing = Array.from(usersByEmail.values())[0];
            if (existing) Object.assign(existing, args.data);
            return existing;
          },
        },
        emailVerificationToken: {
          create: async () => ({ id: 'evt-1' }),
        },
        passwordResetToken: {
          updateMany: async () => ({ count: 0 }),
          create: async (args: { data: Record<string, unknown> }) => {
            const rec = { id: 'prt-1', usedAt: null, ...args.data };
            resetTokens.set(String(args.data.tokenHash), rec);
            return rec;
          },
          findUnique: async (args: { where: { tokenHash: string } }) =>
            resetTokens.get(args.where.tokenHash) ?? null,
          update: async (args: { data: { usedAt: Date } }) => {
            for (const rec of resetTokens.values()) rec.usedAt = args.data.usedAt;
          },
        },
        session: {
          create: async (args: { data: Record<string, unknown> }) => {
            const s = { id: `sess-${sessions.size + 1}`, ...args.data };
            sessions.set(String(args.data.tokenHash), s);
            return s;
          },
          deleteMany: async () => {
            const count = sessions.size;
            sessions.clear();
            return { count };
          },
        },
        workspaceMember: { findMany: async () => [] },
        $transaction: async (fnOrOps: unknown) => {
          if (typeof fnOrOps === 'function') {
            return (fnOrOps as (tx: unknown) => Promise<unknown>)(mockPrisma.client);
          }
          return Promise.all(fnOrOps as Promise<unknown>[]);
        },
      },
    } as unknown as PrismaService;

    const authService = new AuthService(mockPrisma);

    const reg = await authService.register({
      email: 'Alex@Company.com',
      password: 'StrongPassword123!',
      name: 'Alex',
    });
    assert.equal(reg.session.user.email, 'alex@company.com');
    assert.ok(reg.devVerificationToken);
    assert.equal(sessions.size, 1);

    await assert.rejects(
      () =>
        authService.register({
          email: 'alex@company.com',
          password: 'StrongPassword123!',
        }),
      ConflictException,
    );

    const forgot = await authService.forgotPassword({ email: 'alex@company.com' });
    assert.ok(forgot.devToken);

    await authService.resetPassword({
      token: forgot.devToken!,
      password: 'NewStrongPassword456!',
    });
    // All sessions must be revoked on password reset
    assert.equal(sessions.size, 0);
  });

  it('SessionAuthGuard rejects missing and expired cookies', async () => {
    const expiredHash = hashOpaqueToken('expired-raw-token');
    const mockPrisma = {
      client: {
        session: {
          findUnique: async (args: { where: { tokenHash: string } }) => {
            if (args.where.tokenHash === expiredHash) {
              return {
                id: 'sess-exp',
                userId: 'user-1',
                activeWorkspaceId: null,
                expiresAt: new Date(Date.now() - 10_000),
                user: {
                  id: 'user-1',
                  email: 'a@b.com',
                  name: 'A',
                  emailVerifiedAt: null,
                  isPlatformAdmin: false,
                  isSuspended: false,
                  createdAt: new Date(),
                },
              };
            }
            return null;
          },
          deleteMany: async () => ({ count: 1 }),
        },
      },
    } as unknown as PrismaService;

    const reflector = { getAllAndOverride: () => false } as unknown as Reflector;
    const guard = new SessionAuthGuard(reflector, mockPrisma);

    const makeCtx = (cookies: Record<string, string>) =>
      ({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({ cookies, headers: {}, params: {} }),
        }),
      }) as unknown as ExecutionContext;

    await assert.rejects(() => guard.canActivate(makeCtx({})), UnauthorizedException);
    await assert.rejects(
      () => guard.canActivate(makeCtx({ coldreach_session: 'expired-raw-token' })),
      UnauthorizedException,
    );
  });

  it('WorkspaceMemberGuard enforces strict cross-tenant isolation', async () => {
    const mockPrisma = {
      client: {
        workspaceMember: {
          findUnique: async (args: {
            where: { workspaceId_userId: { workspaceId: string; userId: string } };
          }) => {
            const { workspaceId, userId } = args.where.workspaceId_userId;
            if (workspaceId === 'ws-own' && userId === 'user-1') {
              return {
                id: 'mem-1',
                workspaceId: 'ws-own',
                userId: 'user-1',
                role: 'OWNER',
                workspace: {
                  id: 'ws-own',
                  name: 'Own',
                  slug: 'own',
                  createdAt: new Date(),
                  updatedAt: new Date(),
                },
              };
            }
            return null;
          },
        },
      },
    } as unknown as PrismaService;

    const guard = new WorkspaceMemberGuard(mockPrisma);

    const makeCtx = (workspaceId: string) =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({
            authUser: { id: 'user-1' },
            params: { workspaceId },
            headers: {},
          }),
        }),
      }) as unknown as ExecutionContext;

    assert.equal(await guard.canActivate(makeCtx('ws-own')), true);
    await assert.rejects(
      () => guard.canActivate(makeCtx('ws-other-tenant')),
      ForbiddenException,
    );
  });
});
