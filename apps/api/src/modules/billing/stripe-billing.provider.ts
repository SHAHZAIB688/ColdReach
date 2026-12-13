import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import type { PlanId, SubscriptionStatus } from '@coldreach/shared';

import { env } from '../../config/env.js';
import type {
  BillingPortalParams,
  BillingProviderAdapter,
  CheckoutSessionParams,
  VerifiedBillingWebhookEvent,
} from './billing-provider.interface.js';

export interface StripeConfig {
  secretKey: string | undefined;
  webhookSecret: string | undefined;
  priceMap: Partial<Record<Exclude<PlanId, 'free'>, string | undefined>>;
}

function mapStripeStatus(status?: string): SubscriptionStatus {
  switch (status) {
    case 'trialing':
      return 'TRIALING';
    case 'active':
      return 'ACTIVE';
    case 'past_due':
      return 'PAST_DUE';
    case 'canceled':
      return 'CANCELED';
    case 'paused':
      return 'PAUSED';
    default:
      return 'INCOMPLETE';
  }
}

@Injectable()
export class StripeBillingProvider implements BillingProviderAdapter {
  public readonly providerName = 'stripe';
  private readonly config: StripeConfig;
  private readonly fetchFn: typeof fetch;

  constructor(
    @Optional() config?: StripeConfig,
    @Optional() fetchFn: typeof fetch = fetch,
  ) {
    this.config = config ?? {
      secretKey: env.STRIPE_SECRET_KEY,
      webhookSecret: env.STRIPE_WEBHOOK_SECRET,
      priceMap: {
        starter: env.STRIPE_PRICE_STARTER,
        pro: env.STRIPE_PRICE_PRO,
        business: env.STRIPE_PRICE_BUSINESS,
      },
    };
    this.fetchFn = fetchFn;
  }

  private assertConfigured(): string {
    if (!this.config.secretKey) {
      throw new BadRequestException(
        'Stripe billing is not configured on the server.',
      );
    }
    return this.config.secretKey;
  }

  private resolvePriceId(planId: Exclude<PlanId, 'free'>): string {
    const priceId = this.config.priceMap[planId];
    if (!priceId) {
      throw new BadRequestException(
        `Stripe price ID for plan "${planId}" is not configured.`,
      );
    }
    return priceId;
  }

  private resolvePlanFromPriceId(priceId?: string): PlanId | undefined {
    if (!priceId) return undefined;
    for (const [planId, configuredPrice] of Object.entries(
      this.config.priceMap,
    )) {
      if (configuredPrice === priceId) {
        return planId as PlanId;
      }
    }
    return undefined;
  }

  async createCheckoutSession(
    params: CheckoutSessionParams,
  ): Promise<{ checkoutUrl: string; sessionId: string }> {
    const secretKey = this.assertConfigured();
    const priceId = this.resolvePriceId(params.planId);

    const form = new URLSearchParams({
      mode: 'subscription',
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      'line_items[0][price]': priceId,
      'line_items[0][quantity]': '1',
      client_reference_id: params.workspaceId,
      'metadata[workspaceId]': params.workspaceId,
      'metadata[planId]': params.planId,
      'subscription_data[metadata][workspaceId]': params.workspaceId,
      'subscription_data[metadata][planId]': params.planId,
    });

    if (params.existingCustomerId) {
      form.set('customer', params.existingCustomerId);
    } else {
      form.set('customer_email', params.customerEmail);
    }

    const res = await this.fetchFn(
      'https://api.stripe.com/v1/checkout/sessions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      },
    );

    const json = (await res.json().catch(() => ({}))) as {
      id?: string;
      url?: string;
      error?: { message?: string };
    };
    if (!res.ok || !json.id || !json.url) {
      throw new BadRequestException(
        json.error?.message ?? 'Failed to create Stripe checkout session.',
      );
    }

    return { checkoutUrl: json.url, sessionId: json.id };
  }

  async createBillingPortalSession(
    params: BillingPortalParams,
  ): Promise<{ portalUrl: string }> {
    const secretKey = this.assertConfigured();
    const res = await this.fetchFn(
      'https://api.stripe.com/v1/billing_portal/sessions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          customer: params.customerId,
          return_url: params.returnUrl,
        }).toString(),
      },
    );

    const json = (await res.json().catch(() => ({}))) as {
      url?: string;
      error?: { message?: string };
    };
    if (!res.ok || !json.url) {
      throw new BadRequestException(
        json.error?.message ?? 'Failed to create billing portal session.',
      );
    }
    return { portalUrl: json.url };
  }

  async updateSubscriptionPlan(
    providerSubscriptionId: string,
    planId: Exclude<PlanId, 'free'>,
  ): Promise<{ status: SubscriptionStatus }> {
    const secretKey = this.assertConfigured();
    const priceId = this.resolvePriceId(planId);

    const subRes = await this.fetchFn(
      `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
      { headers: { Authorization: `Bearer ${secretKey}` } },
    );
    const subJson = (await subRes.json().catch(() => ({}))) as {
      items?: { data?: Array<{ id: string }> };
      error?: { message?: string };
    };
    const itemId = subJson.items?.data?.[0]?.id;
    if (!subRes.ok || !itemId) {
      throw new BadRequestException(
        subJson.error?.message ?? 'Unable to load Stripe subscription items.',
      );
    }

    const updateRes = await this.fetchFn(
      `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          'items[0][id]': itemId,
          'items[0][price]': priceId,
          'metadata[planId]': planId,
        }).toString(),
      },
    );
    const updatedJson = (await updateRes.json().catch(() => ({}))) as {
      status?: string;
      error?: { message?: string };
    };
    if (!updateRes.ok) {
      throw new BadRequestException(
        updatedJson.error?.message ?? 'Failed to update Stripe subscription.',
      );
    }

    return { status: mapStripeStatus(updatedJson.status) };
  }

  async cancelSubscription(
    providerSubscriptionId: string,
    immediate: boolean,
  ): Promise<{ status: SubscriptionStatus; cancelAtPeriodEnd: boolean }> {
    const secretKey = this.assertConfigured();

    const res = immediate
      ? await this.fetchFn(
          `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${secretKey}` },
          },
        )
      : await this.fetchFn(
          `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(providerSubscriptionId)}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${secretKey}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
              cancel_at_period_end: 'true',
            }).toString(),
          },
        );

    const json = (await res.json().catch(() => ({}))) as {
      status?: string;
      cancel_at_period_end?: boolean;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new BadRequestException(
        json.error?.message ?? 'Failed to cancel Stripe subscription.',
      );
    }

    return {
      status: mapStripeStatus(json.status),
      cancelAtPeriodEnd: Boolean(json.cancel_at_period_end),
    };
  }

  verifyAndParseWebhook(
    rawBody: Buffer | string,
    signatureHeader: string | undefined,
  ): VerifiedBillingWebhookEvent {
    if (!this.config.webhookSecret) {
      throw new UnauthorizedException('Billing webhook secret is not configured.');
    }
    if (!signatureHeader) {
      throw new UnauthorizedException('Missing Stripe-Signature header.');
    }

    const parts = signatureHeader.split(',');
    const timestampPart = parts.find((p) => p.startsWith('t='))?.slice(2);
    const v1Signatures = parts
      .filter((p) => p.startsWith('v1='))
      .map((p) => p.slice(3));

    if (!timestampPart || v1Signatures.length === 0) {
      throw new UnauthorizedException('Malformed Stripe-Signature header.');
    }

    const timestampSec = Number.parseInt(timestampPart, 10);
    if (
      Number.isNaN(timestampSec) ||
      Math.abs(Math.floor(Date.now() / 1000) - timestampSec) > 300
    ) {
      throw new UnauthorizedException('Webhook signature timestamp is outside tolerance.');
    }

    const payloadString = Buffer.isBuffer(rawBody)
      ? rawBody.toString('utf8')
      : rawBody;
    const signedPayload = `${timestampPart}.${payloadString}`;
    const expectedHex = createHmac('sha256', this.config.webhookSecret)
      .update(signedPayload, 'utf8')
      .digest('hex');

    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const verified = v1Signatures.some((sig) => {
      try {
        const sigBuf = Buffer.from(sig, 'hex');
        return (
          sigBuf.length === expectedBuf.length &&
          timingSafeEqual(sigBuf, expectedBuf)
        );
      } catch {
        return false;
      }
    });

    if (!verified) {
      throw new UnauthorizedException('Invalid billing webhook signature.');
    }

    const event = JSON.parse(payloadString) as {
      id: string;
      type: string;
      data?: { object?: Record<string, unknown> };
    };
    const obj = (event.data?.object ?? {}) as Record<string, unknown>;
    const metadata = (obj.metadata ?? {}) as Record<string, string | undefined>;

    const base: VerifiedBillingWebhookEvent = {
      provider: this.providerName,
      providerEventId: event.id,
      eventType: event.type,
      ...(metadata.workspaceId || typeof obj.client_reference_id === 'string'
        ? {
            workspaceId:
              metadata.workspaceId ?? (obj.client_reference_id as string),
          }
        : {}),
      ...(typeof obj.customer === 'string'
        ? { providerCustomerId: obj.customer }
        : {}),
    };

    if (event.type === 'checkout.session.completed') {
      return {
        ...base,
        ...(typeof obj.subscription === 'string'
          ? { providerSubscriptionId: obj.subscription }
          : {}),
        ...(metadata.planId ? { planId: metadata.planId as PlanId } : {}),
        subscriptionStatus: 'ACTIVE',
      };
    }

    if (
      event.type === 'customer.subscription.updated' ||
      event.type === 'customer.subscription.deleted'
    ) {
      const items = (obj.items as { data?: Array<{ price?: { id?: string } }> })
        ?.data;
      const priceId = items?.[0]?.price?.id;
      const planId =
        (metadata.planId as PlanId | undefined) ??
        this.resolvePlanFromPriceId(priceId);
      const periodStart =
        typeof obj.current_period_start === 'number'
          ? new Date(obj.current_period_start * 1000)
          : undefined;
      const periodEnd =
        typeof obj.current_period_end === 'number'
          ? new Date(obj.current_period_end * 1000)
          : undefined;

      return {
        ...base,
        ...(typeof obj.id === 'string' ? { providerSubscriptionId: obj.id } : {}),
        ...(planId ? { planId } : {}),
        subscriptionStatus:
          event.type === 'customer.subscription.deleted'
            ? 'CANCELED'
            : mapStripeStatus(obj.status as string | undefined),
        ...(periodStart ? { currentPeriodStart: periodStart } : {}),
        ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}),
        ...(typeof obj.cancel_at_period_end === 'boolean'
          ? { cancelAtPeriodEnd: obj.cancel_at_period_end }
          : {}),
      };
    }

    if (
      event.type === 'invoice.paid' ||
      event.type === 'invoice.payment_failed'
    ) {
      return {
        ...base,
        ...(typeof obj.subscription === 'string'
          ? { providerSubscriptionId: obj.subscription }
          : {}),
        ...(event.type === 'invoice.payment_failed'
          ? { subscriptionStatus: 'PAST_DUE' }
          : {}),
        ...(typeof obj.id === 'string'
          ? {
              invoice: {
                providerInvoiceId: obj.id,
                amountCents:
                  typeof obj.amount_paid === 'number'
                    ? obj.amount_paid
                    : typeof obj.amount_due === 'number'
                      ? obj.amount_due
                      : 0,
                currency:
                  typeof obj.currency === 'string' ? obj.currency : 'usd',
                status:
                  event.type === 'invoice.paid' ? 'paid' : 'open',
                ...(typeof obj.hosted_invoice_url === 'string'
                  ? { hostedInvoiceUrl: obj.hosted_invoice_url }
                  : {}),
              },
            }
          : {}),
      };
    }

    return base;
  }
}
