import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PLAN_CATALOG,
  type AdminAuditLogItem,
  type AdminPlatformStats,
  type AdminUserItem,
  type AdminWorkspaceItem,
  type PlanId,
  type SubscriptionStatus,
  type UpdateAdminUserRequest,
  type UpdateAdminWorkspaceRequest,
} from '@coldreach/shared';

import { PrismaService } from '../../common/prisma/prisma.service.js';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getPlatformStats(): Promise<AdminPlatformStats> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      suspendedUsers,
      totalWorkspaces,
      suspendedWorkspaces,
      totalLeads,
      emailsSent30d,
      verificationsAgg,
      subscriptions,
    ] = await Promise.all([
      this.prisma.client.user.count(),
      this.prisma.client.user.count({ where: { isSuspended: true } }),
      this.prisma.client.workspace.count(),
      this.prisma.client.workspace.count({ where: { isSuspended: true } }),
      this.prisma.client.lead.count(),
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
      this.prisma.client.subscription.findMany({
        where: { status: { in: ['TRIALING', 'ACTIVE', 'PAST_DUE'] } },
        select: { planId: true },
      }),
    ]);

    const subscriptionsByPlan: Record<PlanId, number> = {
      free: 0,
      starter: 0,
      pro: 0,
      business: 0,
    };
    let paidWorkspaceCount = 0;
    for (const sub of subscriptions) {
      if (sub.planId in subscriptionsByPlan && sub.planId !== 'free') {
        subscriptionsByPlan[sub.planId as PlanId] += 1;
        paidWorkspaceCount += 1;
      }
    }
    subscriptionsByPlan.free = Math.max(0, totalWorkspaces - paidWorkspaceCount);

    return {
      totalUsers,
      suspendedUsers,
      totalWorkspaces,
      suspendedWorkspaces,
      totalLeads,
      emailsSent30d,
      verifications30d: Number(verificationsAgg._sum.quantity ?? 0),
      subscriptionsByPlan,
    };
  }

  async listUsers(): Promise<AdminUserItem[]> {
    const users = await this.prisma.client.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        email: true,
        name: true,
        isPlatformAdmin: true,
        isSuspended: true,
        emailVerifiedAt: true,
        createdAt: true,
        _count: { select: { memberships: true } },
      },
    });

    return users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      isPlatformAdmin: u.isPlatformAdmin,
      isSuspended: u.isSuspended,
      emailVerifiedAt: u.emailVerifiedAt
        ? u.emailVerifiedAt.toISOString()
        : null,
      workspaceCount: u._count.memberships,
      createdAt: u.createdAt.toISOString(),
    }));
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
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('User not found.');
    }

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
        select: {
          id: true,
          email: true,
          name: true,
          isPlatformAdmin: true,
          isSuspended: true,
          emailVerifiedAt: true,
          createdAt: true,
          _count: { select: { memberships: true } },
        },
      });

      if (dto.isSuspended === true) {
        await tx.session.deleteMany({ where: { userId: targetUserId } });
      }

      return user;
    });

    return {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      isPlatformAdmin: updated.isPlatformAdmin,
      isSuspended: updated.isSuspended,
      emailVerifiedAt: updated.emailVerifiedAt
        ? updated.emailVerifiedAt.toISOString()
        : null,
      workspaceCount: updated._count.memberships,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async listWorkspaces(): Promise<AdminWorkspaceItem[]> {
    const workspaces = await this.prisma.client.workspace.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        name: true,
        slug: true,
        isSuspended: true,
        createdAt: true,
        _count: { select: { members: true, leads: true } },
        subscription: { select: { planId: true, status: true } },
      },
    });

    return workspaces.map((w) => ({
      id: w.id,
      name: w.name,
      slug: w.slug,
      isSuspended: w.isSuspended,
      memberCount: w._count.members,
      leadCount: w._count.leads,
      planId: (w.subscription?.planId && w.subscription.planId in PLAN_CATALOG
        ? w.subscription.planId
        : 'free') as PlanId,
      subscriptionStatus: (w.subscription?.status ?? 'ACTIVE') as SubscriptionStatus,
      createdAt: w.createdAt.toISOString(),
    }));
  }

  async updateWorkspace(
    actorAdminId: string,
    workspaceId: string,
    dto: UpdateAdminWorkspaceRequest,
  ): Promise<AdminWorkspaceItem> {
    const existing = await this.prisma.client.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Workspace not found.');
    }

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
          action: 'admin.workspace_updated',
          entityType: 'Workspace',
          entityId: workspaceId,
          metadata: {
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
    return list.find((w) => w.id === workspaceId)!;
  }

  async listAuditLogs(): Promise<AdminAuditLogItem[]> {
    const logs = await this.prisma.client.auditLog.findMany({
      orderBy: { occurredAt: 'desc' },
      take: 100,
      select: {
        id: true,
        workspaceId: true,
        action: true,
        entityType: true,
        entityId: true,
        occurredAt: true,
        workspace: { select: { name: true } },
        actor: { select: { email: true } },
      },
    });

    return logs.map((l) => ({
      id: l.id,
      workspaceId: l.workspaceId,
      workspaceName: l.workspace.name,
      actorEmail: l.actor?.email ?? null,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      occurredAt: l.occurredAt.toISOString(),
    }));
  }
}
