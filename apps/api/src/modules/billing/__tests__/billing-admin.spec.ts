process.env.NODE_ENV ??= 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/coldreach_test';

import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  ForbiddenException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { describe, it } from 'node:test';

import type { PrismaService } from '../../../common/prisma/prisma.service.js';
import { PlatformAdminGuard } from '../../admin/platform-admin.guard.js';
import { AdminService } from '../../admin/admin.service.js';
import type { WorkspaceMembershipContext } from '../../workspaces/workspace.decorators.js';
import { BillingService } from '../billing.service.js';
import { EntitlementService } from '../entitlement.service.js';
import { StripeBillingProvider } from '../stripe-billing.provider.js';

function createActor(): WorkspaceMembershipContext {
  return {
    id: 'mem-1',
    workspaceId: 'ws-1',
    userId: 'user-1',
    role: 'OWNER',
    workspace: {
      id: 'ws-1',
      name: 'Test Workspace',
      slug: 'test-workspace',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };
}

function signStripePayload(payload: string, secret: string): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const sig = createHmac('sha256', secret)
    .update(`${timestamp}.${payload}`, 'utf8')
    .digest('hex');
  return `t=${timestamp},v1=${sig}`;
}

describe('EntitlementService usage limits', () => {
  it('enforces Free plan limits and unlocks higher limits on Pro plan', async () => {
    let sub: { planId: string; status: string; currentPeriodStart: Date | null } | null =
      null;
    const leadsCount = 250;

    const mockPrisma = {
      client: {
        subscription: { findUnique: async () => sub },
        workspaceMember: { count: async () => 1 },
        lead: { count: async () => leadsCount },
        emailAccount: { count: async () => 1 },
        campaign: { count: async () => 0 },
        emailJob: { count: async () => 0 },
        usageRecord: { aggregate: async () => ({ _sum: { quantity: 0 } }) },
      },
    } as unknown as PrismaService;

    const entitlement = new EntitlementService(mockPrisma);

    // At 250/250 on Free plan -> adding 1 lead is blocked
    await assert.rejects(
      () => entitlement.assertWithinLimit('ws-1', 'leads', 1),
      ForbiddenException,
    );

    // Canceled Pro subscription falls back to Free limits
    sub = { planId: 'pro', status: 'CANCELED', currentPeriodStart: null };
    await assert.rejects(
      () => entitlement.assertWithinLimit('ws-1', 'leads', 1),
      ForbiddenException,
    );

    // Active Pro subscription allows up to 25,000 leads
    sub = { planId: 'pro', status: 'ACTIVE', currentPeriodStart: null };
    await entitlement.assertWithinLimit('ws-1', 'leads', 1);
  });
});

describe('BillingService webhook verification, idempotency, and subscription transitions', () => {
  it('verifies Stripe webhook signature, prevents duplicates, and updates subscription & invoice', async () => {
    const webhookSecret = 'whsec_test_secret_123';
    const seenEvents = new Set<string>();
    let storedSub: Record<string, unknown> | null = null;
    let storedInvoice: Record<string, unknown> | null = null;

    const mockPrisma = {
      client: {
        billingWebhookEvent: {
          findUnique: async (args: {
            where: { provider_providerEventId: { providerEventId: string } };
          }) =>
            seenEvents.has(args.where.provider_providerEventId.providerEventId)
              ? { id: 'bwe-1' }
              : null,
          create: async (args: { data: { providerEventId: string } }) => {
            seenEvents.add(args.data.providerEventId);
            return { id: 'bwe-1' };
          },
        },
        subscription: {
          findUnique: async () => storedSub,
          upsert: async (args: { create: Record<string, unknown>; update: Record<string, unknown> }) => {
            storedSub = storedSub
              ? { ...storedSub, ...args.update }
              : { id: 'sub-1', ...args.create };
            return storedSub;
          },
          update: async (args: { data: Record<string, unknown> }) => {
            storedSub = { ...storedSub, ...args.data };
            return storedSub;
          },
        },
        invoice: {
          upsert: async (args: { create: Record<string, unknown> }) => {
            storedInvoice = { id: 'inv-1', ...args.create };
            return storedInvoice;
          },
        },
        $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
          fn(mockPrisma.client),
      },
    } as unknown as PrismaService;

    const provider = new StripeBillingProvider(
      {
        secretKey: 'sk_test_123',
        webhookSecret,
        priceMap: { starter: 'price_starter', pro: 'price_pro', business: 'price_biz' },
      },
      (async () =>
        new Response(JSON.stringify({ status: 'canceled', cancel_at_period_end: false }), {
          status: 200,
        })) as typeof fetch,
    );

    const service = new BillingService(
      mockPrisma,
      new EntitlementService(mockPrisma),
      provider,
    );

    const checkoutPayload = JSON.stringify({
      id: 'evt_checkout_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          client_reference_id: 'ws-1',
          customer: 'cus_123',
          subscription: 'sub_123',
          metadata: { workspaceId: 'ws-1', planId: 'pro' },
        },
      },
    });

    // Bad signature rejected
    await assert.rejects(
      () => service.processWebhook(checkoutPayload, 't=123,v1=deadbeef'),
      UnauthorizedException,
    );

    // Valid signature accepted
    const res1 = await service.processWebhook(
      checkoutPayload,
      signStripePayload(checkoutPayload, webhookSecret),
    );
    assert.deepEqual(res1, { received: true, deduplicated: false });
    assert.equal(storedSub?.planId, 'pro');
    assert.equal(storedSub?.status, 'ACTIVE');

    // Duplicate event deduplicated
    const res2 = await service.processWebhook(
      checkoutPayload,
      signStripePayload(checkoutPayload, webhookSecret),
    );
    assert.deepEqual(res2, { received: true, deduplicated: true });

    // Invoice paid webhook recorded
    const invoicePayload = JSON.stringify({
      id: 'evt_inv_1',
      type: 'invoice.paid',
      data: {
        object: {
          id: 'in_123',
          customer: 'cus_123',
          subscription: 'sub_123',
          amount_paid: 9900,
          currency: 'usd',
          hosted_invoice_url: 'https://invoice.stripe.com/i/123',
        },
      },
    });
    await service.processWebhook(
      invoicePayload,
      signStripePayload(invoicePayload, webhookSecret),
    );
    assert.equal(storedInvoice?.amountCents, 9900);
    assert.equal(storedInvoice?.status, 'paid');

    // Immediate cancellation resets to free/CANCELED
    const canceled = await service.cancelSubscription(createActor(), {
      immediate: true,
    });
    assert.equal(canceled.status, 'CANCELED');
    assert.equal(canceled.planId, 'free');
  });
});

describe('PlatformAdminGuard and AdminService authorization', () => {
  it('blocks non-admins and allows verified platform admins', async () => {
    let dbUser = { isPlatformAdmin: false, isSuspended: false };
    const mockPrisma = {
      client: {
        user: {
          findUnique: async () => dbUser,
        },
      },
    } as unknown as PrismaService;

    const guard = new PlatformAdminGuard(mockPrisma);
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ authUser: { id: 'user-1' } }),
      }),
    } as unknown as ExecutionContext;

    await assert.rejects(() => guard.canActivate(ctx), ForbiddenException);

    dbUser = { isPlatformAdmin: true, isSuspended: true };
    await assert.rejects(() => guard.canActivate(ctx), ForbiddenException);

    dbUser = { isPlatformAdmin: true, isSuspended: false };
    assert.equal(await guard.canActivate(ctx), true);

    const adminService = new AdminService(mockPrisma);
    await assert.rejects(
      () => adminService.updateUser('admin-1', 'admin-1', { isSuspended: true }),
      /cannot suspend themselves/,
    );
  });
});
