import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  PLAN_CATALOG,
  type PlanDefinition,
  type PlanId,
  type PlanLimits,
  type WorkspaceUsageSnapshot,
} from '@coldreach/shared';

import { PrismaService } from '../../common/prisma/prisma.service.js';

export type LimitResource = keyof PlanLimits;

@Injectable()
export class EntitlementService {
  constructor(private readonly prisma: PrismaService) {}

  getPlanDefinition(planId?: string | null): PlanDefinition {
    if (planId && planId in PLAN_CATALOG) {
      return PLAN_CATALOG[planId as PlanId];
    }
    return PLAN_CATALOG.free;
  }

  async getWorkspacePlanAndUsage(workspaceId: string): Promise<{
    plan: PlanDefinition;
    usage: WorkspaceUsageSnapshot;
  }> {
    const subscription = await this.prisma.client.subscription.findUnique({
      where: { workspaceId },
      select: { planId: true, status: true, currentPeriodStart: true },
    });

    const isActiveSub =
      subscription &&
      ['TRIALING', 'ACTIVE', 'PAST_DUE'].includes(subscription.status);
    const plan = this.getPlanDefinition(isActiveSub ? subscription.planId : 'free');

    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const periodStart = subscription?.currentPeriodStart ?? monthStart;

    const [
      teamMembers,
      leads,
      emailAccounts,
      activeCampaigns,
      monthlyEmails,
      verificationAgg,
    ] = await Promise.all([
      this.prisma.client.workspaceMember.count({ where: { workspaceId } }),
      this.prisma.client.lead.count({ where: { workspaceId } }),
      this.prisma.client.emailAccount.count({
        where: { workspaceId, status: { not: 'DISCONNECTED' } },
      }),
      this.prisma.client.campaign.count({
        where: { workspaceId, status: { in: ['ACTIVE', 'SCHEDULED'] } },
      }),
      this.prisma.client.emailJob.count({
        where: {
          workspaceId,
          status: 'SENT',
          processedAt: { gte: periodStart },
        },
      }),
      this.prisma.client.usageRecord.aggregate({
        where: {
          workspaceId,
          metric: 'EMAIL_VERIFIED',
          occurredAt: { gte: periodStart },
        },
        _sum: { quantity: true },
      }),
    ]);

    return {
      plan,
      usage: {
        teamMembers,
        leads,
        emailAccounts,
        activeCampaigns,
        monthlyEmails,
        verificationCredits: Number(verificationAgg._sum.quantity ?? 0),
      },
    };
  }

  async assertWithinLimit(
    workspaceId: string,
    resource: LimitResource,
    increment = 1,
  ): Promise<void> {
    const { plan, usage } = await this.getWorkspacePlanAndUsage(workspaceId);
    const current = usage[resource];
    const limit = plan.limits[resource];

    if (current + increment > limit) {
      throw new ForbiddenException(
        `Workspace has reached the ${plan.name} plan limit for ${resource} (${current}/${limit}). Upgrade your plan to continue.`,
      );
    }
  }
}
