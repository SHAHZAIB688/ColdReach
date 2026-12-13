process.env.NODE_ENV ??= 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/coldreach_test';

import assert from 'node:assert/strict';
import { Module } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import { describe, it } from 'node:test';
import cookieParser from 'cookie-parser';

import { PrismaService } from '../common/prisma/prisma.service.js';
import { AdminModule } from '../modules/admin/admin.module.js';
import { AuthModule } from '../modules/auth/auth.module.js';
import { SessionAuthGuard } from '../modules/auth/session-auth.guard.js';
import { BillingWebhookController } from '../modules/billing/billing-webhook.controller.js';
import { BillingService } from '../modules/billing/billing.service.js';
import { EntitlementService } from '../modules/billing/entitlement.service.js';
import { StripeBillingProvider } from '../modules/billing/stripe-billing.provider.js';
import { HealthModule } from '../modules/health/health.module.js';

function createInMemoryPrisma(): PrismaService {
  const users = new Map<string, Record<string, unknown>>();
  const sessions = new Map<string, Record<string, unknown>>();

  return {
    client: {
      $queryRawUnsafe: async () => [{ '?column?': 1 }],
      user: {
        findUnique: async (args: { where: { email?: string; id?: string } }) => {
          if (args.where.email) {
            return (
              Array.from(users.values()).find((u) => u.email === args.where.email) ??
              null
            );
          }
          if (args.where.id) {
            return users.get(args.where.id) ?? null;
          }
          return null;
        },
        create: async (args: { data: Record<string, unknown> }) => {
          const user = {
            id: `user-${users.size + 1}`,
            emailVerifiedAt: null,
            isPlatformAdmin: false,
            isSuspended: false,
            createdAt: new Date(),
            ...args.data,
          };
          users.set(user.id, user);
          return user;
        },
      },
      emailVerificationToken: { create: async () => ({ id: 'evt-1' }) },
      session: {
        create: async (args: { data: Record<string, unknown> }) => {
          const s = { id: `sess-${sessions.size + 1}`, ...args.data };
          sessions.set(String(args.data.tokenHash), s);
          return s;
        },
        findUnique: async (args: { where: { tokenHash: string } }) => {
          const s = sessions.get(args.where.tokenHash);
          if (!s) return null;
          const u = users.get(String(s.userId));
          return { ...s, user: u };
        },
      },
      workspaceMember: { findMany: async () => [] },
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn((this as unknown as PrismaService)?.client ?? {
          user: {
            create: async (args: { data: Record<string, unknown> }) => {
              const user = {
                id: `user-${users.size + 1}`,
                emailVerifiedAt: null,
                isPlatformAdmin: false,
                isSuspended: false,
                createdAt: new Date(),
                ...args.data,
              };
              users.set(user.id, user);
              return user;
            },
          },
          emailVerificationToken: { create: async () => ({ id: 'evt-1' }) },
        }),
    },
  } as unknown as PrismaService;
}

describe('API HTTP Integration', () => {
  it('enforces auth guards, sets HttpOnly session cookie, blocks non-admin, and validates webhooks', async () => {
    const mockPrisma = createInMemoryPrisma();

    @Module({
      imports: [HealthModule, AuthModule, AdminModule],
      controllers: [BillingWebhookController],
      providers: [
        { provide: PrismaService, useValue: mockPrisma },
        { provide: APP_GUARD, useClass: SessionAuthGuard },
        EntitlementService,
        {
          provide: StripeBillingProvider,
          useValue: new StripeBillingProvider({
            secretKey: 'sk_test',
            webhookSecret: 'whsec_test',
            priceMap: {},
          }),
        },
        BillingService,
      ],
      exports: [PrismaService],
    })
    class TestApiModule {}

    const app = await NestFactory.create(TestApiModule, {
      logger: false,
      rawBody: true,
    });
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');

    const address = app.getHttpServer().address() as { port: number };
    const baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

    try {
      // 1. Public health endpoint
      const healthRes = await fetch(`${baseUrl}/health`);
      assert.equal(healthRes.status, 200);
      const healthJson = (await healthRes.json()) as { status: string };
      assert.equal(healthJson.status, 'ok');

      // 2. Protected route rejects unauthenticated request
      const unauthMe = await fetch(`${baseUrl}/auth/me`);
      assert.equal(unauthMe.status, 401);

      // 3. Register returns 201 and sets HttpOnly cookie
      const regRes = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'integration@coldreach.test',
          password: 'SecurePassword123!',
          name: 'Integration User',
        }),
      });
      assert.equal(regRes.status, 201);
      const setCookie = regRes.headers.get('set-cookie') ?? '';
      assert.match(setCookie, /coldreach_session=/);
      assert.match(setCookie, /HttpOnly/i);
      const cookiePair = setCookie.split(';')[0]!;

      // 4. Authenticated /auth/me succeeds with cookie
      const authMe = await fetch(`${baseUrl}/auth/me`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(authMe.status, 200);
      const meJson = (await authMe.json()) as {
        data: { user: { email: string } };
      };
      assert.equal(meJson.data.user.email, 'integration@coldreach.test');

      // 5. Non-admin blocked from /admin/overview
      const adminRes = await fetch(`${baseUrl}/admin/overview`, {
        headers: { Cookie: cookiePair },
      });
      assert.equal(adminRes.status, 403);

      // 6. Webhook rejects invalid signature
      const webhookRes = await fetch(`${baseUrl}/billing/webhooks/stripe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'stripe-signature': 't=123,v1=invalid',
        },
        body: JSON.stringify({ id: 'evt_1', type: 'invoice.paid' }),
      });
      assert.equal(webhookRes.status, 401);
    } finally {
      await app.close();
    }
  });
});
