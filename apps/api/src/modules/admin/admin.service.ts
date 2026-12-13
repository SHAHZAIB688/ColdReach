import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PLAN_CATALOG,
  type AdminAnalyticsResponse,
  type AdminAuditLogItem,
  type AdminCampaignActivityRow,
  type AdminCampaignItem,
  type AdminCampaignListFilters,
  type AdminEmailAccountItem,
  type AdminEmailAccountListFilters,
  type AdminEmailActivityPoint,
  type AdminPaymentItem,
  type AdminPlanItem,
  type AdminPlatformSettings,
  type AdminPlatformStats,
  type AdminRevenueByPlan,
  type AdminRevenueMonth,
  type AdminRevenueOverview,
  type AdminSubscriptionDistribution,
  type AdminSubscriptionItem,
  type AdminSubscriptionListFilters,
  type AdminSystemLogItem,
  type AdminTrendPoint,
  type AdminUserDetail,
  type AdminUserItem,
  type AdminUserListFilters,
  type AdminWorkspaceDetail,
  type AdminWorkspaceItem,
  type AdminWorkspaceListFilters,
  type AnalyticsDateRange,
  type PlanId,
  type SubscriptionStatus,
  type UpdateAdminPlatformSettingsRequest,
  type UpdateAdminUserRequest,
  type UpdateAdminWorkspaceRequest,
} from '@coldreach/shared';

import { PrismaService } from '../../common/prisma/prisma.service.js';

const ADMIN_LIST_LIMIT = 100;
const PLAN_IDS: PlanId[] = ['free', 'starter', 'pro', 'business'];
const PAID_SUBSCRIPTION_STATUSES: SubscriptionStatus[] = [
  'TRIALING',
  'ACTIVE',
  'PAST_DUE',
];
const DEFAULT_SUPPORT_EMAIL = 'support@coldreach.app';

function rangeToDays(range: AnalyticsDateRange): number {
  switch (range) {
    case '7D':
      return 7;
    case '90D':
      return 90;
    default:
      return 30;
  }
}

function emptyPlanCounts(): Record<PlanId, number> {
  return { free: 0, starter: 0, pro: 0, business: 0 };
}

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------------------------------------------------------------------
  // Shared helpers
  // ---------------------------------------------------------------------------

  /**
   * Aggregates the active (paid) subscriptions by plan and derives MRR from the
   * shared plan catalog. Free workspaces are inferred from the workspace total
   * so the distribution always adds up to the number of workspaces.
   */
  private async loadSubscriptionCounts(): Promise<{
    byPlan: Record<PlanId, number>;
    mrrCents: number;
    activeCount: number;
  }> {
    const [subscriptions, totalWorkspaces] = await Promise.all([
      this.prisma.client.subscription.findMany({
        where: { status: { in: PAID_SUBSCRIPTION_STATUSES } },
        select: { planId: true },
      }),
      this.prisma.client.workspace.count(),
    ]);

    const byPlan = emptyPlanCounts();
    let mrrCents = 0;
    let paidCount = 0;

    for (const subscription of subscriptions) {
      const planId = subscription.planId as PlanId;
      if (planId !== 'free' && planId in PLAN_CATALOG) {
        byPlan[planId] += 1;
        paidCount += 1;
        mrrCents += PLAN_CATALOG[planId].monthlyPriceCents;
      }
    }

    byPlan.free = Math.max(0, totalWorkspaces - paidCount);

    return { byPlan, mrrCents, activeCount: subscriptions.length };
  }

  private dayKeys(days: number): string[] {
    const keys: string[] = [];
    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const day = new Date(Date.now() - offset * 24 * 60 * 60 * 1000);
      keys.push(day.toISOString().slice(0, 10));
    }
    return keys;
  }

  private monthKeys(count: number): string[] {
    const base = new Date();
    base.setDate(1);
    base.setHours(0, 0, 0, 0);
    const keys: string[] = [];
    for (let offset = count - 1; offset >= 0; offset -= 1) {
      const month = new Date(base);
      month.setMonth(month.getMonth() - offset);
      keys.push(
        `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`,
      );
    }
    return keys;
  }

  // ---------------------------------------------------------------------------
  // Overview
  // ---------------------------------------------------------------------------

  async getPlatformStats(): Promise<AdminPlatformStats> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      suspendedUsers,
      newUsers30d,
      totalWorkspaces,
      suspendedWorkspaces,
      newWorkspaces30d,
      totalLeads,
      totalCampaigns,
      activeCampaigns,
      emailsSent30d,
      verificationsAgg,
      subscriptionCounts,
    ] = await Promise.all([
      this.prisma.client.user.count(),
      this.prisma.client.user.count({ where: { isSuspended: true } }),
      this.prisma.client.user.count({
        where: { createdAt: { gte: thirtyDaysAgo } },
      }),
      this.prisma.client.workspace.count(),
      this.prisma.client.workspace.count({ where: { isSuspended: true } }),
      this.prisma.client.workspace.count({
        where: { createdAt: { gte: thirtyDaysAgo } },
      }),
      this.prisma.client.lead.count(),
      this.prisma.client.campaign.count(),
      this.prisma.client.campaign.count({ where: { status: 'ACTIVE' } }),
      this.prisma.client.emailJob.count({
        where: { status: 'SENT', processedAt: { gte: thirtyDaysAgo } },
      }),
      this.prisma.client.usageRecord.aggregate({
        where: {
          metric: 'EMAIL_VERIFIED',
          occurredAt: { gte: thirtyDaysAgo },
        },
        _sum: { quantity: true },
      }),
      this.loadSubscriptionCounts(),
    ]);

    return {
      totalUsers,
      suspendedUsers,
      newUsers30d,
      totalWorkspaces,
      suspendedWorkspaces,
      newWorkspaces30d,
      activeSubscriptions: subscriptionCounts.activeCount,
      totalCampaigns,
      activeCampaigns,
      totalLeads,
      emailsSent30d,
      verifications30d: Number(verificationsAgg._sum.quantity ?? 0),
      mrrCents: subscriptionCounts.mrrCents,
      revenueCurrency: 'usd',
      subscriptionsByPlan: subscriptionCounts.byPlan,
    };
  }

  // ---------------------------------------------------------------------------
  // Analytics
  // ---------------------------------------------------------------------------

  async getAnalytics(range: AnalyticsDateRange): Promise<AdminAnalyticsResponse> {
    const days = rangeToDays(range);
    const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const to = new Date();

    const [registrations, workspaces, jobs, sentGroups, subscriptionCounts] =
      await Promise.all([
        this.prisma.client.user.findMany({
          where: { createdAt: { gte: from } },
          select: { createdAt: true },
        }),
        this.prisma.client.workspace.findMany({
          where: { createdAt: { gte: from } },
          select: { createdAt: true },
        }),
        this.prisma.client.emailJob.findMany({
          where: {
            status: { in: ['SENT', 'FAILED'] },
            processedAt: { gte: from },
          },
          select: { processedAt: true, status: true },
        }),
        this.prisma.client.emailJob.groupBy({
          by: ['campaignId'],
          where: {
            status: 'SENT',
            processedAt: { gte: from },
            campaignId: { not: null },
          },
          _count: { _all: true },
        }),
        this.loadSubscriptionCounts(),
      ]);

    const dateKeys = this.dayKeys(days);

    const registrationsByDay = new Map<string, number>();
    for (const user of registrations) {
      const key = user.createdAt.toISOString().slice(0, 10);
      registrationsByDay.set(key, (registrationsByDay.get(key) ?? 0) + 1);
    }

    const workspaceByDay = new Map<string, number>();
    for (const workspace of workspaces) {
      const key = workspace.createdAt.toISOString().slice(0, 10);
      workspaceByDay.set(key, (workspaceByDay.get(key) ?? 0) + 1);
    }

    const sentByDay = new Map<string, number>();
    const failedByDay = new Map<string, number>();
    for (const job of jobs) {
      if (!job.processedAt) continue;
      const key = job.processedAt.toISOString().slice(0, 10);
      if (job.status === 'SENT') {
        sentByDay.set(key, (sentByDay.get(key) ?? 0) + 1);
      } else {
        failedByDay.set(key, (failedByDay.get(key) ?? 0) + 1);
      }
    }

    const userRegistrations: AdminTrendPoint[] = dateKeys.map((date) => ({
      date,
      count: registrationsByDay.get(date) ?? 0,
    }));
    const workspaceGrowth: AdminTrendPoint[] = dateKeys.map((date) => ({
      date,
      count: workspaceByDay.get(date) ?? 0,
    }));
    const emailActivity: AdminEmailActivityPoint[] = dateKeys.map((date) => ({
      date,
      sent: sentByDay.get(date) ?? 0,
      failed: failedByDay.get(date) ?? 0,
    }));

    const ranked = [...sentGroups]
      .filter((group): group is typeof group & { campaignId: string } =>
        Boolean(group.campaignId),
      )
      .sort((a, b) => b._count._all - a._count._all)
      .slice(0, 10);

    const campaignIds = ranked.map((group) => group.campaignId);
    const campaigns = campaignIds.length
      ? await this.prisma.client.campaign.findMany({
          where: { id: { in: campaignIds } },
          select: {
            id: true,
            name: true,
            status: true,
            createdAt: true,
            workspace: { select: { name: true } },
          },
        })
      : [];
    const campaignById = new Map(campaigns.map((c) => [c.id, c]));

    const campaignActivity: AdminCampaignActivityRow[] = ranked.flatMap(
      (group) => {
        const campaign = campaignById.get(group.campaignId);
        if (!campaign) return [];
        return [
          {
            campaignId: campaign.id,
            name: campaign.name,
            status: campaign.status,
            workspaceName: campaign.workspace.name,
            sent: group._count._all,
            createdAt: campaign.createdAt.toISOString(),
          },
        ];
      },
    );

    const subscriptionDistribution: AdminSubscriptionDistribution[] = PLAN_IDS.map(
      (planId) => ({ planId, count: subscriptionCounts.byPlan[planId] }),
    );

    return {
      range,
      fromIso: from.toISOString(),
      toIso: to.toISOString(),
      userRegistrations,
      workspaceGrowth,
      emailActivity,
      campaignActivity,
      subscriptionDistribution,
      revenueTrend: await this.loadMonthlyRevenue(6),
    };
  }

  private async loadMonthlyRevenue(months: number): Promise<AdminRevenueMonth[]> {
    const base = new Date();
    base.setDate(1);
    base.setHours(0, 0, 0, 0);
    const since = new Date(base);
    since.setMonth(since.getMonth() - (months - 1));

    const invoices = await this.prisma.client.invoice.findMany({
      where: { issuedAt: { gte: since } },
      select: { amountCents: true, issuedAt: true },
    });

    const sums = new Map<string, { amountCents: number; invoiceCount: number }>();
    for (const invoice of invoices) {
      const key = `${invoice.issuedAt.getFullYear()}-${String(
        invoice.issuedAt.getMonth() + 1,
      ).padStart(2, '0')}`;
      const bucket = sums.get(key) ?? { amountCents: 0, invoiceCount: 0 };
      bucket.amountCents += invoice.amountCents;
      bucket.invoiceCount += 1;
      sums.set(key, bucket);
    }

    return this.monthKeys(months).map((month) => {
      const bucket = sums.get(month) ?? { amountCents: 0, invoiceCount: 0 };
      return { month, amountCents: bucket.amountCents, invoiceCount: bucket.invoiceCount };
    });
  }

  // ---------------------------------------------------------------------------
  // Users
  // ---------------------------------------------------------------------------

  private toAdminUser(user: {
    id: string;
    email: string;
    name: string | null;
    isPlatformAdmin: boolean;
    isSuspended: boolean;
    emailVerifiedAt: Date | null;
    createdAt: Date;
    _count: { memberships: number };
  }): AdminUserItem {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      isPlatformAdmin: user.isPlatformAdmin,
      isSuspended: user.isSuspended,
      emailVerifiedAt: user.emailVerifiedAt
        ? user.emailVerifiedAt.toISOString()
        : null,
      workspaceCount: user._count.memberships,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private readonly userSelect = {
    id: true,
    email: true,
    name: true,
    isPlatformAdmin: true,
    isSuspended: true,
    emailVerifiedAt: true,
    createdAt: true,
    _count: { select: { memberships: true } },
  } as const;

  async listUsers(filters: AdminUserListFilters = {}): Promise<AdminUserItem[]> {
    const search = filters.search?.trim();
    const users = await this.prisma.client.user.findMany({
      where: {
        ...(search
          ? {
              OR: [
                { email: { contains: search, mode: 'insensitive' as const } },
                { name: { contains: search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
        ...(filters.role === 'admin' ? { isPlatformAdmin: true } : {}),
        ...(filters.role === 'user' ? { isPlatformAdmin: false } : {}),
        ...(filters.status === 'active' ? { isSuspended: false } : {}),
        ...(filters.status === 'suspended' ? { isSuspended: true } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: ADMIN_LIST_LIMIT,
      select: this.userSelect,
    });

    return users.map((user) => this.toAdminUser(user));
  }

  async getUserDetail(userId: string): Promise<AdminUserDetail> {
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: {
        ...this.userSelect,
        memberships: {
          orderBy: { createdAt: 'asc' },
          select: {
            role: true,
            workspace: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const [activeSessions, lastSession] = await Promise.all([
      this.prisma.client.session.count({
        where: { userId, expiresAt: { gt: new Date() } },
      }),
      this.prisma.client.session.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
    ]);

    return {
      ...this.toAdminUser(user),
      memberships: user.memberships.map((membership) => ({
        workspaceId: membership.workspace.id,
        workspaceName: membership.workspace.name,
        role: membership.role,
      })),
      activeSessions,
      lastSessionAt: lastSession?.createdAt.toISOString() ?? null,
    };
  }

  async updateUser(
    actorAdminId: string,
    targetUserId: string,
    dto: UpdateAdminUserRequest,
  ): Promise<AdminUserItem> {
    if (actorAdminId === targetUserId && dto.isSuspended === true) {
      throw new BadRequestException('Platform admins cannot suspend themselves.');
    }
    if (actorAdminId === targetUserId && dto.isPlatformAdmin === false) {
      throw new BadRequestException(
        'Platform admins cannot revoke their own admin access.',
      );
    }

    const existing = await this.prisma.client.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true },
    });
    if (!existing) {
      throw new NotFoundException('User not found.');
    }

    const action =
      dto.isSuspended === true
        ? 'admin.user_suspended'
        : dto.isSuspended === false
          ? 'admin.user_reactivated'
          : 'admin.user_updated';

    const updated = await this.prisma.client.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: targetUserId },
        data: {
          ...(dto.isSuspended !== undefined
            ? { isSuspended: dto.isSuspended }
            : {}),
          ...(dto.isPlatformAdmin !== undefined
            ? { isPlatformAdmin: dto.isPlatformAdmin }
            : {}),
        },
        select: this.userSelect,
      });

      if (dto.isSuspended === true) {
        await tx.session.deleteMany({ where: { userId: targetUserId } });
      }

      await tx.auditLog.create({
        data: {
          actorUserId: actorAdminId,
          action,
          entityType: 'User',
          entityId: targetUserId,
          metadata: {
            targetEmail: existing.email,
            ...(dto.isSuspended !== undefined
              ? { isSuspended: dto.isSuspended }
              : {}),
            ...(dto.isPlatformAdmin !== undefined
              ? { isPlatformAdmin: dto.isPlatformAdmin }
              : {}),
          },
        },
      });

      return user;
    });

    return this.toAdminUser(updated);
  }

  // ---------------------------------------------------------------------------
  // Workspaces
  // ---------------------------------------------------------------------------

  async listWorkspaces(
    filters: AdminWorkspaceListFilters = {},
  ): Promise<AdminWorkspaceItem[]> {
    const search = filters.search?.trim();
    const workspaces = await this.prisma.client.workspace.findMany({
      where: {
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                { slug: { contains: search, mode: 'insensitive' as const } },
              ],
            }
          : {}),
        ...(filters.status === 'active' ? { isSuspended: false } : {}),
        ...(filters.status === 'suspended' ? { isSuspended: true } : {}),
        ...(filters.planId
          ? { subscription: { is: { planId: filters.planId } } }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: ADMIN_LIST_LIMIT,
      select: {
        id: true,
        name: true,
        slug: true,
        isSuspended: true,
        createdAt: true,
        _count: {
          select: {
            members: true,
            leads: true,
            campaigns: true,
            emailAccounts: true,
          },
        },
        subscription: { select: { planId: true, status: true } },
        members: {
          where: { role: 'OWNER' },
          take: 1,
          select: { user: { select: { email: true, name: true } } },
        },
      },
    });

    return workspaces.map((workspace) => this.toAdminWorkspace(workspace));
  }

  private toAdminWorkspace(workspace: {
    id: string;
    name: string;
    slug: string;
    isSuspended: boolean;
    createdAt: Date;
    _count: {
      members: number;
      leads: number;
      campaigns: number;
      emailAccounts: number;
    };
    subscription: { planId: string; status: string } | null;
    members: { user: { email: string; name: string | null } }[];
  }): AdminWorkspaceItem {
    const owner = workspace.members[0]?.user ?? null;
    const planId =
      workspace.subscription?.planId &&
      workspace.subscription.planId in PLAN_CATALOG
        ? (workspace.subscription.planId as PlanId)
        : 'free';

    return {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      ownerEmail: owner?.email ?? null,
      ownerName: owner?.name ?? null,
      isSuspended: workspace.isSuspended,
      memberCount: workspace._count.members,
      leadCount: workspace._count.leads,
      campaignCount: workspace._count.campaigns,
      emailAccountCount: workspace._count.emailAccounts,
      planId,
      subscriptionStatus: (workspace.subscription?.status ??
        'ACTIVE') as SubscriptionStatus,
      createdAt: workspace.createdAt.toISOString(),
    };
  }

  async getWorkspaceDetail(workspaceId: string): Promise<AdminWorkspaceDetail> {
    const workspace = await this.prisma.client.workspace.findUnique({
      where: { id: workspaceId },
      select: {
        id: true,
        name: true,
        slug: true,
        isSuspended: true,
        createdAt: true,
        _count: {
          select: {
            members: true,
            leads: true,
            campaigns: true,
            emailAccounts: true,
          },
        },
        subscription: { select: { planId: true, status: true } },
        members: {
          orderBy: { createdAt: 'asc' },
          select: {
            role: true,
            createdAt: true,
            user: { select: { id: true, email: true, name: true } },
          },
        },
      },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found.');
    }

    const base = this.toAdminWorkspace({
      ...workspace,
      members: [],
    });

    return {
      ...base,
      members: workspace.members.map((membership) => ({
        userId: membership.user.id,
        email: membership.user.email,
        name: membership.user.name,
        role: membership.role,
        joinedAt: membership.createdAt.toISOString(),
      })),
    };
  }

  async updateWorkspace(
    actorAdminId: string,
    workspaceId: string,
    dto: UpdateAdminWorkspaceRequest,
  ): Promise<AdminWorkspaceItem> {
    const existing = await this.prisma.client.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, name: true },
    });
    if (!existing) {
      throw new NotFoundException('Workspace not found.');
    }

    const action =
      dto.isSuspended === true
        ? 'admin.workspace_suspended'
        : dto.isSuspended === false
          ? 'admin.workspace_reactivated'
          : 'admin.workspace_updated';

    await this.prisma.client.$transaction(async (tx) => {
      if (dto.isSuspended !== undefined) {
        await tx.workspace.update({
          where: { id: workspaceId },
          data: { isSuspended: dto.isSuspended },
        });
      }

      if (dto.planId !== undefined || dto.subscriptionStatus !== undefined) {
        await tx.subscription.upsert({
          where: { workspaceId },
          update: {
            ...(dto.planId !== undefined ? { planId: dto.planId } : {}),
            ...(dto.subscriptionStatus !== undefined
              ? { status: dto.subscriptionStatus }
              : {}),
          },
          create: {
            workspaceId,
            provider: 'admin',
            planId: dto.planId ?? 'free',
            status: dto.subscriptionStatus ?? 'ACTIVE',
          },
        });
      }

      await tx.auditLog.create({
        data: {
          workspaceId,
          actorUserId: actorAdminId,
          action,
          entityType: 'Workspace',
          entityId: workspaceId,
          metadata: {
            targetName: existing.name,
            ...(dto.isSuspended !== undefined
              ? { isSuspended: dto.isSuspended }
              : {}),
            ...(dto.planId !== undefined ? { planId: dto.planId } : {}),
            ...(dto.subscriptionStatus !== undefined
              ? { subscriptionStatus: dto.subscriptionStatus }
              : {}),
          },
        },
      });
    });

    const list = await this.listWorkspaces();
    return list.find((workspace) => workspace.id === workspaceId)!;
  }

  // ---------------------------------------------------------------------------
  // Campaigns
  // ---------------------------------------------------------------------------

  async listCampaigns(
    filters: AdminCampaignListFilters = {},
  ): Promise<AdminCampaignItem[]> {
    const search = filters.search?.trim();
    const campaigns = await this.prisma.client.campaign.findMany({
      where: {
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                {
                  workspace: {
                    is: { name: { contains: search, mode: 'insensitive' as const } },
                  },
                },
              ],
            }
          : {}),
        ...(filters.status ? { status: filters.status } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: ADMIN_LIST_LIMIT,
      select: {
        id: true,
        name: true,
        status: true,
        createdAt: true,
        startedAt: true,
        completedAt: true,
        workspace: {
          select: {
            id: true,
            name: true,
            members: {
              where: { role: 'OWNER' },
              take: 1,
              select: { user: { select: { email: true } } },
            },
          },
        },
        emailAccount: { select: { emailAddress: true } },
        leadList: { select: { name: true } },
        _count: { select: { leads: true } },
      },
    });

    const campaignIds = campaigns.map((campaign) => campaign.id);
    const sentByCampaign = new Map<string, { sent: number; failed: number }>();
    if (campaignIds.length) {
      const statusGroups = await this.prisma.client.emailJob.groupBy({
        by: ['campaignId', 'status'],
        where: {
          campaignId: { in: campaignIds },
          status: { in: ['SENT', 'FAILED'] },
        },
        _count: { _all: true },
      });
      for (const group of statusGroups) {
        if (!group.campaignId) continue;
        const bucket =
          sentByCampaign.get(group.campaignId) ?? { sent: 0, failed: 0 };
        if (group.status === 'SENT') bucket.sent += group._count._all;
        else bucket.failed += group._count._all;
        sentByCampaign.set(group.campaignId, bucket);
      }
    }

    return campaigns.map((campaign) => {
      const counts = sentByCampaign.get(campaign.id) ?? { sent: 0, failed: 0 };
      return {
        id: campaign.id,
        name: campaign.name,
        workspaceId: campaign.workspace.id,
        workspaceName: campaign.workspace.name,
        ownerEmail: campaign.workspace.members[0]?.user.email ?? null,
        status: campaign.status,
        emailAccountAddress: campaign.emailAccount?.emailAddress ?? null,
        leadListName: campaign.leadList?.name ?? null,
        enrolledLeads: campaign._count.leads,
        sentCount: counts.sent,
        failedCount: counts.failed,
        createdAt: campaign.createdAt.toISOString(),
        startedAt: campaign.startedAt?.toISOString() ?? null,
        completedAt: campaign.completedAt?.toISOString() ?? null,
      };
    });
  }

  // ---------------------------------------------------------------------------
  // Email accounts
  // ---------------------------------------------------------------------------

  async listEmailAccounts(
    filters: AdminEmailAccountListFilters = {},
  ): Promise<AdminEmailAccountItem[]> {
    const search = filters.search?.trim();
    const accounts = await this.prisma.client.emailAccount.findMany({
      where: {
        ...(search
          ? {
              OR: [
                {
                  emailAddress: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
                {
                  workspace: {
                    is: { name: { contains: search, mode: 'insensitive' as const } },
                  },
                },
              ],
            }
          : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.provider ? { provider: filters.provider } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: ADMIN_LIST_LIMIT,
      select: {
        id: true,
        workspaceId: true,
        provider: true,
        emailAddress: true,
        displayName: true,
        status: true,
        isPaused: true,
        lastCheckedAt: true,
        lastErrorCode: true,
        lastErrorMessage: true,
        dailySendLimit: true,
        hourlySendLimit: true,
        createdAt: true,
        workspace: { select: { name: true } },
        _count: { select: { campaigns: true } },
      },
    });

    return accounts.map((account) => ({
      id: account.id,
      workspaceId: account.workspaceId,
      workspaceName: account.workspace.name,
      provider: account.provider,
      emailAddress: account.emailAddress,
      displayName: account.displayName,
      status: account.status,
      isPaused: account.isPaused,
      lastCheckedAt: account.lastCheckedAt?.toISOString() ?? null,
      lastErrorCode: account.lastErrorCode,
      lastErrorMessage: account.lastErrorMessage,
      dailySendLimit: account.dailySendLimit,
      hourlySendLimit: account.hourlySendLimit,
      campaignCount: account._count.campaigns,
      createdAt: account.createdAt.toISOString(),
    }));
  }

  // ---------------------------------------------------------------------------
  // Plans, subscriptions, payments, revenue
  // ---------------------------------------------------------------------------

  async listPlans(): Promise<AdminPlanItem[]> {
    const { byPlan } = await this.loadSubscriptionCounts();
    return PLAN_IDS.map((planId) => {
      const definition = PLAN_CATALOG[planId];
      return {
        ...definition,
        subscriberCount: byPlan[planId],
        mrrCents: definition.monthlyPriceCents * byPlan[planId],
      };
    });
  }

  async listSubscriptions(
    filters: AdminSubscriptionListFilters = {},
  ): Promise<AdminSubscriptionItem[]> {
    const search = filters.search?.trim();
    const subscriptions = await this.prisma.client.subscription.findMany({
      where: {
        ...(search
          ? {
              workspace: {
                is: { name: { contains: search, mode: 'insensitive' as const } },
              },
            }
          : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.planId ? { planId: filters.planId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: ADMIN_LIST_LIMIT,
      select: {
        id: true,
        workspaceId: true,
        provider: true,
        planId: true,
        status: true,
        currentPeriodStart: true,
        currentPeriodEnd: true,
        cancelAtPeriodEnd: true,
        createdAt: true,
        workspace: { select: { name: true } },
      },
    });

    return subscriptions.map((subscription) => ({
      id: subscription.id,
      workspaceId: subscription.workspaceId,
      workspaceName: subscription.workspace.name,
      provider: subscription.provider,
      planId: (subscription.planId in PLAN_CATALOG
        ? subscription.planId
        : 'free') as PlanId,
      status: subscription.status,
      currentPeriodStart:
        subscription.currentPeriodStart?.toISOString() ?? null,
      currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      createdAt: subscription.createdAt.toISOString(),
    }));
  }

  async listPayments(search?: string): Promise<AdminPaymentItem[]> {
    const term = search?.trim();
    const invoices = await this.prisma.client.invoice.findMany({
      where: {
        ...(term
          ? {
              OR: [
                {
                  providerInvoiceId: {
                    contains: term,
                    mode: 'insensitive' as const,
                  },
                },
                {
                  workspace: {
                    is: { name: { contains: term, mode: 'insensitive' as const } },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: { issuedAt: 'desc' },
      take: ADMIN_LIST_LIMIT,
      select: {
        id: true,
        workspaceId: true,
        provider: true,
        providerInvoiceId: true,
        amountCents: true,
        currency: true,
        status: true,
        hostedInvoiceUrl: true,
        issuedAt: true,
        workspace: { select: { name: true } },
      },
    });

    return invoices.map((invoice) => ({
      id: invoice.id,
      workspaceId: invoice.workspaceId,
      workspaceName: invoice.workspace.name,
      provider: invoice.provider,
      providerInvoiceId: invoice.providerInvoiceId,
      amountCents: invoice.amountCents,
      currency: invoice.currency,
      status: invoice.status,
      hostedInvoiceUrl: invoice.hostedInvoiceUrl,
      issuedAt: invoice.issuedAt.toISOString(),
    }));
  }

  async getRevenueOverview(): Promise<AdminRevenueOverview> {
    const { byPlan, mrrCents, activeCount } = await this.loadSubscriptionCounts();

    const byPlanRows: AdminRevenueByPlan[] = PLAN_IDS.map((planId) => ({
      planId,
      subscriberCount: byPlan[planId],
      monthlyCents: PLAN_CATALOG[planId].monthlyPriceCents * byPlan[planId],
    }));

    const paidSubscriptions = await this.prisma.client.subscription.count({
      where: {
        status: { in: PAID_SUBSCRIPTION_STATUSES },
        planId: { not: 'free' },
      },
    });

    return {
      mrrCents,
      arrCents: mrrCents * 12,
      activeSubscriptions: activeCount,
      paidSubscriptions,
      currency: 'usd',
      byPlan: byPlanRows,
      monthly: await this.loadMonthlyRevenue(6),
    };
  }

  // ---------------------------------------------------------------------------
  // System + audit logs
  // ---------------------------------------------------------------------------

  async listSystemLogs(): Promise<AdminSystemLogItem[]> {
    const [webhookEvents, failedJobs] = await Promise.all([
      this.prisma.client.billingWebhookEvent.findMany({
        orderBy: { processedAt: 'desc' },
        take: ADMIN_LIST_LIMIT,
        select: {
          id: true,
          provider: true,
          eventType: true,
          processedAt: true,
        },
      }),
      this.prisma.client.emailJob.findMany({
        where: { status: 'FAILED' },
        orderBy: { updatedAt: 'desc' },
        take: ADMIN_LIST_LIMIT,
        select: {
          id: true,
          workspaceId: true,
          lastErrorCode: true,
          lastErrorMessage: true,
          processedAt: true,
          updatedAt: true,
          workspace: { select: { name: true } },
        },
      }),
    ]);

    const billingLogs: AdminSystemLogItem[] = webhookEvents.map((event) => ({
      id: `billing:${event.id}`,
      kind: 'billing-webhook',
      provider: event.provider,
      scope: 'billing',
      message: event.eventType,
      workspaceId: null,
      workspaceName: null,
      occurredAt: event.processedAt.toISOString(),
    }));

    const emailLogs: AdminSystemLogItem[] = failedJobs.map((job) => ({
      id: `email:${job.id}`,
      kind: 'email-failure',
      provider: null,
      scope: job.lastErrorCode ?? 'sending',
      message: job.lastErrorMessage ?? 'Email job failed.',
      workspaceId: job.workspaceId,
      workspaceName: job.workspace.name,
      occurredAt: (job.processedAt ?? job.updatedAt).toISOString(),
    }));

    return [...billingLogs, ...emailLogs]
      .sort(
        (a, b) =>
          new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime(),
      )
      .slice(0, ADMIN_LIST_LIMIT);
  }

  async listAuditLogs(): Promise<AdminAuditLogItem[]> {
    const logs = await this.prisma.client.auditLog.findMany({
      orderBy: { occurredAt: 'desc' },
      take: ADMIN_LIST_LIMIT,
      select: {
        id: true,
        workspaceId: true,
        actorUserId: true,
        action: true,
        entityType: true,
        entityId: true,
        metadata: true,
        occurredAt: true,
        workspace: { select: { name: true } },
        actor: { select: { email: true } },
      },
    });

    return logs.map((log) => {
      const metadata =
        log.metadata && typeof log.metadata === 'object'
          ? (log.metadata as Record<string, unknown>)
          : null;
      const targetLabel =
        (metadata?.['targetName'] as string | undefined) ??
        (metadata?.['targetEmail'] as string | undefined) ??
        null;
      const result =
        (metadata?.['result'] as string | undefined) ?? 'success';

      return {
        id: log.id,
        actorUserId: log.actorUserId,
        actorEmail: log.actor?.email ?? null,
        action: log.action,
        targetType: log.entityType,
        targetId: log.entityId,
        targetLabel,
        workspaceName: log.workspace?.name ?? null,
        result,
        occurredAt: log.occurredAt.toISOString(),
      };
    });
  }

  // ---------------------------------------------------------------------------
  // Platform settings
  // ---------------------------------------------------------------------------

  async getSettings(): Promise<AdminPlatformSettings> {
    const row = await this.prisma.client.platformSetting.findUnique({
      where: { id: 'global' },
    });

    let updatedByEmail: string | null = null;
    if (row?.updatedByUserId) {
      const actor = await this.prisma.client.user.findUnique({
        where: { id: row.updatedByUserId },
        select: { email: true },
      });
      updatedByEmail = actor?.email ?? null;
    }

    return {
      registrationEnabled: row?.registrationEnabled ?? true,
      emailVerificationRequired: row?.emailVerificationRequired ?? true,
      maintenanceMode: row?.maintenanceMode ?? false,
      defaultPlanId: (row?.defaultPlanId ?? 'free') as PlanId,
      maxWorkspacesPerUser: row?.maxWorkspacesPerUser ?? 5,
      supportEmail: row?.supportEmail ?? DEFAULT_SUPPORT_EMAIL,
      updatedAt: row?.updatedAt.toISOString() ?? null,
      updatedByEmail,
    };
  }

  async updateSettings(
    actorAdminId: string,
    dto: UpdateAdminPlatformSettingsRequest,
  ): Promise<AdminPlatformSettings> {
    if (dto.maxWorkspacesPerUser !== undefined && dto.maxWorkspacesPerUser < 1) {
      throw new BadRequestException('maxWorkspacesPerUser must be at least 1.');
    }

    await this.prisma.client.$transaction(async (tx) => {
      await tx.platformSetting.upsert({
        where: { id: 'global' },
        update: {
          ...(dto.registrationEnabled !== undefined
            ? { registrationEnabled: dto.registrationEnabled }
            : {}),
          ...(dto.emailVerificationRequired !== undefined
            ? { emailVerificationRequired: dto.emailVerificationRequired }
            : {}),
          ...(dto.maintenanceMode !== undefined
            ? { maintenanceMode: dto.maintenanceMode }
            : {}),
          ...(dto.defaultPlanId !== undefined
            ? { defaultPlanId: dto.defaultPlanId }
            : {}),
          ...(dto.maxWorkspacesPerUser !== undefined
            ? { maxWorkspacesPerUser: dto.maxWorkspacesPerUser }
            : {}),
          ...(dto.supportEmail !== undefined
            ? { supportEmail: dto.supportEmail }
            : {}),
          updatedByUserId: actorAdminId,
        },
        create: {
          id: 'global',
          ...(dto.registrationEnabled !== undefined
            ? { registrationEnabled: dto.registrationEnabled }
            : {}),
          ...(dto.emailVerificationRequired !== undefined
            ? { emailVerificationRequired: dto.emailVerificationRequired }
            : {}),
          ...(dto.maintenanceMode !== undefined
            ? { maintenanceMode: dto.maintenanceMode }
            : {}),
          ...(dto.defaultPlanId !== undefined
            ? { defaultPlanId: dto.defaultPlanId }
            : {}),
          ...(dto.maxWorkspacesPerUser !== undefined
            ? { maxWorkspacesPerUser: dto.maxWorkspacesPerUser }
            : {}),
          ...(dto.supportEmail !== undefined
            ? { supportEmail: dto.supportEmail }
            : {}),
          updatedByUserId: actorAdminId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actorAdminId,
          action: 'admin.settings_updated',
          entityType: 'PlatformSetting',
          entityId: 'global',
          metadata: { result: 'success', changes: { ...dto } },
        },
      });
    });

    return this.getSettings();
  }
}
