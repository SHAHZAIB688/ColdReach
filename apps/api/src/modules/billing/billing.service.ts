import { BadRequestException, Injectable } from '@nestjs/common';
import {
  PLAN_CATALOG,
  type CancelSubscriptionRequest,
  type CreateCheckoutRequest,
  type CreateCheckoutResponse,
  type CreatePortalResponse,
  type InvoiceItem,
  type PlanId,
  type SubscriptionStatus,
  type UpdateSubscriptionRequest,
  type WorkspaceBillingOverview,
  type WorkspaceSubscriptionItem,
} from '@coldreach/shared';

import { PrismaService } from '../../common/prisma/prisma.service.js';
import { env } from '../../config/env.js';
import type { WorkspaceMembershipContext } from '../workspaces/workspace.decorators.js';
import type { VerifiedBillingWebhookEvent } from './billing-provider.interface.js';
import { EntitlementService } from './entitlement.service.js';
import { StripeBillingProvider } from './stripe-billing.provider.js';

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlement: EntitlementService,
    private readonly provider: StripeBillingProvider,
  ) {}

  async getBillingOverview(
    workspaceId: string,
  ): Promise<WorkspaceBillingOverview> {
    const [{ plan, usage }, sub, invoices] = await Promise.all([
      this.entitlement.getWorkspacePlanAndUsage(workspaceId),
      this.prisma.client.subscription.findUnique({ where: { workspaceId } }),
      this.prisma.client.invoice.findMany({
        where: { workspaceId },
        orderBy: { issuedAt: 'desc' },
        take: 24,
      }),
    ]);

    const subscription: WorkspaceSubscriptionItem = sub
      ? {
          id: sub.id,
          workspaceId: sub.workspaceId,
          provider: sub.provider,
          planId: (sub.planId in PLAN_CATALOG ? sub.planId : 'free') as PlanId,
          status: sub.status as SubscriptionStatus,
          currentPeriodStart: sub.currentPeriodStart
            ? sub.currentPeriodStart.toISOString()
            : null,
          currentPeriodEnd: sub.currentPeriodEnd
            ? sub.currentPeriodEnd.toISOString()
            : null,
          cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
        }
      : {
          id: null,
          workspaceId,
          provider: this.provider.providerName,
          planId: 'free',
          status: 'ACTIVE',
          currentPeriodStart: null,
          currentPeriodEnd: null,
          cancelAtPeriodEnd: false,
        };

    const mappedInvoices: InvoiceItem[] = invoices.map((inv) => ({
      id: inv.id,
      provider: inv.provider,
      providerInvoiceId: inv.providerInvoiceId,
      amountCents: inv.amountCents,
      currency: inv.currency,
      status: inv.status,
      hostedInvoiceUrl: inv.hostedInvoiceUrl,
      periodStart: inv.periodStart ? inv.periodStart.toISOString() : null,
      periodEnd: inv.periodEnd ? inv.periodEnd.toISOString() : null,
      issuedAt: inv.issuedAt.toISOString(),
    }));

    return {
      subscription,
      currentPlan: plan,
      usage,
      plans: Object.values(PLAN_CATALOG),
      invoices: mappedInvoices,
    };
  }

  async createCheckout(
    actor: WorkspaceMembershipContext,
    customerEmail: string,
    dto: CreateCheckoutRequest,
  ): Promise<CreateCheckoutResponse> {
    const existingSub = await this.prisma.client.subscription.findUnique({
      where: { workspaceId: actor.workspaceId },
      select: { providerCustomerId: true },
    });

    const successUrl = dto.successUrl ?? `${env.WEB_ORIGIN}/billing?checkout=success`;
    const cancelUrl = dto.cancelUrl ?? `${env.WEB_ORIGIN}/billing?checkout=cancelled`;

    return this.provider.createCheckoutSession({
      workspaceId: actor.workspaceId,
      planId: dto.planId,
      customerEmail,
      existingCustomerId: existingSub?.providerCustomerId ?? null,
      successUrl,
      cancelUrl,
    });
  }

  async createPortal(
    actor: WorkspaceMembershipContext,
  ): Promise<CreatePortalResponse> {
    const sub = await this.prisma.client.subscription.findUnique({
      where: { workspaceId: actor.workspaceId },
      select: { providerCustomerId: true },
    });

    if (!sub?.providerCustomerId) {
      throw new BadRequestException(
        'No active billing customer exists for this workspace yet.',
      );
    }

    return this.provider.createBillingPortalSession({
      customerId: sub.providerCustomerId,
      returnUrl: `${env.WEB_ORIGIN}/billing`,
    });
  }

  async updateSubscription(
    actor: WorkspaceMembershipContext,
    dto: UpdateSubscriptionRequest,
  ): Promise<WorkspaceSubscriptionItem> {
    if (dto.planId === 'free') {
      return this.cancelSubscription(actor, { immediate: true });
    }

    const sub = await this.prisma.client.subscription.findUnique({
      where: { workspaceId: actor.workspaceId },
    });

    if (!sub?.providerSubscriptionId) {
      throw new BadRequestException(
        'Start a checkout session to subscribe to a paid plan.',
      );
    }

    const result = await this.provider.updateSubscriptionPlan(
      sub.providerSubscriptionId,
      dto.planId,
    );

    const updated = await this.prisma.client.subscription.update({
      where: { workspaceId: actor.workspaceId },
      data: {
        planId: dto.planId,
        status: result.status,
      },
    });

    return {
      id: updated.id,
      workspaceId: updated.workspaceId,
      provider: updated.provider,
      planId: updated.planId as PlanId,
      status: updated.status as SubscriptionStatus,
      currentPeriodStart: updated.currentPeriodStart
        ? updated.currentPeriodStart.toISOString()
        : null,
      currentPeriodEnd: updated.currentPeriodEnd
        ? updated.currentPeriodEnd.toISOString()
        : null,
      cancelAtPeriodEnd: updated.cancelAtPeriodEnd,
    };
  }

  async cancelSubscription(
    actor: WorkspaceMembershipContext,
    dto: CancelSubscriptionRequest,
  ): Promise<WorkspaceSubscriptionItem> {
    const sub = await this.prisma.client.subscription.findUnique({
      where: { workspaceId: actor.workspaceId },
    });
    if (!sub?.providerSubscriptionId) {
      throw new BadRequestException('No active paid subscription to cancel.');
    }

    const immediate = Boolean(dto.immediate);
    const result = await this.provider.cancelSubscription(
      sub.providerSubscriptionId,
      immediate,
    );

    const updated = await this.prisma.client.subscription.update({
      where: { workspaceId: actor.workspaceId },
      data: {
        status: result.status,
        cancelAtPeriodEnd: result.cancelAtPeriodEnd,
        ...(result.status === 'CANCELED' ? { planId: 'free' } : {}),
      },
    });

    return {
      id: updated.id,
      workspaceId: updated.workspaceId,
      provider: updated.provider,
      planId: updated.planId as PlanId,
      status: updated.status as SubscriptionStatus,
      currentPeriodStart: updated.currentPeriodStart
        ? updated.currentPeriodStart.toISOString()
        : null,
      currentPeriodEnd: updated.currentPeriodEnd
        ? updated.currentPeriodEnd.toISOString()
        : null,
      cancelAtPeriodEnd: updated.cancelAtPeriodEnd,
    };
  }

  async processWebhook(
    rawBody: Buffer | string,
    signatureHeader: string | undefined,
  ): Promise<{ received: true; deduplicated: boolean }> {
    const event = this.provider.verifyAndParseWebhook(rawBody, signatureHeader);
    return this.applyVerifiedWebhookEvent(event);
  }

  async applyVerifiedWebhookEvent(
    event: VerifiedBillingWebhookEvent,
  ): Promise<{ received: true; deduplicated: boolean }> {
    const existingEvent = await this.prisma.client.billingWebhookEvent.findUnique({
      where: {
        provider_providerEventId: {
          provider: event.provider,
          providerEventId: event.providerEventId,
        },
      },
      select: { id: true },
    });

    if (existingEvent) {
      return { received: true, deduplicated: true };
    }

    let workspaceId = event.workspaceId;
    if (!workspaceId && event.providerSubscriptionId) {
      const subBySubId = await this.prisma.client.subscription.findUnique({
        where: {
          provider_providerSubscriptionId: {
            provider: event.provider,
            providerSubscriptionId: event.providerSubscriptionId,
          },
        },
        select: { workspaceId: true },
      });
      workspaceId = subBySubId?.workspaceId;
    }

    if (!workspaceId && event.providerCustomerId) {
      const subByCust = await this.prisma.client.subscription.findUnique({
        where: {
          provider_providerCustomerId: {
            provider: event.provider,
            providerCustomerId: event.providerCustomerId,
          },
        },
        select: { workspaceId: true },
      });
      workspaceId = subByCust?.workspaceId;
    }

    await this.prisma.client.$transaction(async (tx) => {
      await tx.billingWebhookEvent.create({
        data: {
          provider: event.provider,
          providerEventId: event.providerEventId,
          eventType: event.eventType,
        },
      });

      if (!workspaceId) return;

      if (event.subscriptionStatus || event.planId || event.providerSubscriptionId) {
        const nextPlanId =
          event.subscriptionStatus === 'CANCELED'
            ? 'free'
            : event.planId ?? undefined;

        await tx.subscription.upsert({
          where: { workspaceId },
          update: {
            ...(event.providerCustomerId
              ? { providerCustomerId: event.providerCustomerId }
              : {}),
            ...(event.providerSubscriptionId
              ? { providerSubscriptionId: event.providerSubscriptionId }
              : {}),
            ...(nextPlanId ? { planId: nextPlanId } : {}),
            ...(event.subscriptionStatus
              ? { status: event.subscriptionStatus }
              : {}),
            ...(event.currentPeriodStart
              ? { currentPeriodStart: event.currentPeriodStart }
              : {}),
            ...(event.currentPeriodEnd
              ? { currentPeriodEnd: event.currentPeriodEnd }
              : {}),
            ...(event.cancelAtPeriodEnd !== undefined
              ? { cancelAtPeriodEnd: event.cancelAtPeriodEnd }
              : {}),
          },
          create: {
            workspaceId,
            provider: event.provider,
            providerCustomerId: event.providerCustomerId ?? null,
            providerSubscriptionId: event.providerSubscriptionId ?? null,
            planId: nextPlanId ?? 'free',
            status: event.subscriptionStatus ?? 'ACTIVE',
            currentPeriodStart: event.currentPeriodStart ?? null,
            currentPeriodEnd: event.currentPeriodEnd ?? null,
            cancelAtPeriodEnd: event.cancelAtPeriodEnd ?? false,
          },
        });
      }

      if (event.invoice) {
        await tx.invoice.upsert({
          where: {
            provider_providerInvoiceId: {
              provider: event.provider,
              providerInvoiceId: event.invoice.providerInvoiceId,
            },
          },
          update: {
            amountCents: event.invoice.amountCents,
            status: event.invoice.status,
            hostedInvoiceUrl: event.invoice.hostedInvoiceUrl ?? null,
          },
          create: {
            workspaceId,
            provider: event.provider,
            providerInvoiceId: event.invoice.providerInvoiceId,
            amountCents: event.invoice.amountCents,
            currency: event.invoice.currency,
            status: event.invoice.status,
            hostedInvoiceUrl: event.invoice.hostedInvoiceUrl ?? null,
            periodStart: event.invoice.periodStart ?? null,
            periodEnd: event.invoice.periodEnd ?? null,
          },
        });
      }
    });

    return { received: true, deduplicated: false };
  }
}
