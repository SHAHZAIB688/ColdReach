import type { PlanId, SubscriptionStatus } from '@coldreach/shared';

export interface CheckoutSessionParams {
  workspaceId: string;
  planId: Exclude<PlanId, 'free'>;
  customerEmail: string;
  existingCustomerId?: string | null;
  successUrl: string;
  cancelUrl: string;
}

export interface BillingPortalParams {
  customerId: string;
  returnUrl: string;
}

export interface VerifiedBillingWebhookEvent {
  provider: string;
  providerEventId: string;
  eventType: string;
  workspaceId?: string;
  providerCustomerId?: string;
  providerSubscriptionId?: string;
  planId?: PlanId;
  subscriptionStatus?: SubscriptionStatus;
  currentPeriodStart?: Date;
  currentPeriodEnd?: Date;
  cancelAtPeriodEnd?: boolean;
  invoice?: {
    providerInvoiceId: string;
    amountCents: number;
    currency: string;
    status: string;
    hostedInvoiceUrl?: string | null;
    periodStart?: Date;
    periodEnd?: Date;
  };
}

export interface BillingProviderAdapter {
  readonly providerName: string;
  createCheckoutSession(
    params: CheckoutSessionParams,
  ): Promise<{ checkoutUrl: string; sessionId: string }>;
  createBillingPortalSession(
    params: BillingPortalParams,
  ): Promise<{ portalUrl: string }>;
  updateSubscriptionPlan(
    providerSubscriptionId: string,
    planId: Exclude<PlanId, 'free'>,
  ): Promise<{ status: SubscriptionStatus }>;
  cancelSubscription(
    providerSubscriptionId: string,
    immediate: boolean,
  ): Promise<{ status: SubscriptionStatus; cancelAtPeriodEnd: boolean }>;
  verifyAndParseWebhook(
    rawBody: Buffer | string,
    signatureHeader: string | undefined,
  ): VerifiedBillingWebhookEvent;
}
