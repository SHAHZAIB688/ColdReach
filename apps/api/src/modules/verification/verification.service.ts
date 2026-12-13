import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import {
  QUEUE_NAMES,
  type BulkVerifyLeadsResponse,
  type EmailVerificationJobPayload,
  type EmailVerificationResultItem,
  type LeadVerificationStatus,
  type VerificationUsageSummary,
} from '@coldreach/shared';
import type { Queue } from 'bullmq';

import { PrismaService } from '../../common/prisma/prisma.service.js';
import { EntitlementService } from '../billing/entitlement.service.js';
import type { WorkspaceMembershipContext } from '../workspaces/workspace.decorators.js';
import type { BulkVerifyLeadsDto } from './verification.schemas.js';

const VERIFICATION_DISCLAIMER =
  'Verification checks syntax, domain DNS/MX records, disposable domains, and role-based addresses; it does not guarantee mailbox existence or delivery.';

@Injectable()
export class VerificationService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(QUEUE_NAMES.EMAIL_VERIFICATION)
    private readonly verificationQueue: Queue<EmailVerificationJobPayload>,
    @Optional() private readonly entitlement?: EntitlementService,
  ) {}

  async verifyLead(
    actor: WorkspaceMembershipContext,
    leadId: string,
  ): Promise<BulkVerifyLeadsResponse> {
    const lead = await this.prisma.client.lead.findUnique({
      where: { id_workspaceId: { id: leadId, workspaceId: actor.workspaceId } },
      select: { id: true },
    });
    if (!lead) {
      throw new NotFoundException('Lead not found.');
    }
    return this.bulkVerifyLeads(actor, { leadIds: [leadId], reverify: true });
  }

  async bulkVerifyLeads(
    actor: WorkspaceMembershipContext,
    dto: BulkVerifyLeadsDto,
  ): Promise<BulkVerifyLeadsResponse> {
    const uniqueIds = Array.from(new Set(dto.leadIds));
    const leads = await this.prisma.client.lead.findMany({
      where: {
        workspaceId: actor.workspaceId,
        id: { in: uniqueIds },
      },
      select: {
        id: true,
        email: true,
        verificationStatus: true,
      },
    });

    const eligible = leads.filter((lead) => {
      if (dto.reverify) return true;
      return (
        lead.verificationStatus === 'UNVERIFIED' ||
        lead.verificationStatus === 'UNKNOWN'
      );
    });

    const skippedCount = uniqueIds.length - eligible.length;
    if (eligible.length === 0) {
      return { queuedCount: 0, skippedCount, leadIds: [] };
    }

    if (this.entitlement) {
      await this.entitlement.assertWithinLimit(
        actor.workspaceId,
        'verificationCredits',
        eligible.length,
      );
    }

    const eligibleIds = eligible.map((l) => l.id);
    await this.prisma.client.lead.updateMany({
      where: {
        workspaceId: actor.workspaceId,
        id: { in: eligibleIds },
      },
      data: { verificationStatus: 'PENDING' },
    });

    const batchTag = Date.now().toString(36);
    await this.verificationQueue.addBulk(
      eligible.map((lead) => ({
        name: 'verify-lead-email',
        data: {
          workspaceId: actor.workspaceId,
          leadId: lead.id,
          email: lead.email,
        },
        opts: {
          jobId: `verify:${actor.workspaceId}:${lead.id}:${batchTag}`,
          attempts: 3,
          backoff: { type: 'exponential', delay: 3000 },
          removeOnComplete: 500,
        },
      })),
    );

    return {
      queuedCount: eligible.length,
      skippedCount,
      leadIds: eligibleIds,
    };
  }

  async getLeadHistory(
    workspaceId: string,
    leadId: string,
  ): Promise<EmailVerificationResultItem[]> {
    const lead = await this.prisma.client.lead.findUnique({
      where: { id_workspaceId: { id: leadId, workspaceId } },
      select: { id: true },
    });
    if (!lead) {
      throw new NotFoundException('Lead not found.');
    }

    const rows = await this.prisma.client.emailVerificationResult.findMany({
      where: { workspaceId, leadId },
      orderBy: { checkedAt: 'desc' },
      take: 25,
    });

    return rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      leadId: r.leadId,
      email: r.email,
      status: r.status as LeadVerificationStatus,
      provider: r.provider,
      syntaxValid: r.syntaxValid,
      domainValid: r.domainValid,
      dnsValid: r.dnsValid,
      mxFound: r.mxFound,
      isDisposable: r.isDisposable,
      isRoleBased: r.isRoleBased,
      reason: r.reason,
      checkedAt: r.checkedAt.toISOString(),
    }));
  }

  async getUsageSummary(workspaceId: string): Promise<VerificationUsageSummary> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [allTimeAgg, last30Agg, grouped] = await Promise.all([
      this.prisma.client.usageRecord.aggregate({
        where: { workspaceId, metric: 'EMAIL_VERIFIED' },
        _sum: { quantity: true },
      }),
      this.prisma.client.usageRecord.aggregate({
        where: {
          workspaceId,
          metric: 'EMAIL_VERIFIED',
          occurredAt: { gte: thirtyDaysAgo },
        },
        _sum: { quantity: true },
      }),
      this.prisma.client.lead.groupBy({
        by: ['verificationStatus'],
        where: { workspaceId },
        _count: { _all: true },
      }),
    ]);

    const countsByStatus: Record<LeadVerificationStatus, number> = {
      UNVERIFIED: 0,
      PENDING: 0,
      VALID: 0,
      INVALID: 0,
      RISKY: 0,
      UNKNOWN: 0,
    };

    for (const row of grouped) {
      const key = row.verificationStatus as LeadVerificationStatus;
      countsByStatus[key] = row._count._all;
    }

    return {
      totalVerifiedAllTime: Number(allTimeAgg._sum.quantity ?? 0),
      totalVerifiedLast30Days: Number(last30Agg._sum.quantity ?? 0),
      countsByStatus,
      disclaimer: VERIFICATION_DISCLAIMER,
    };
  }
}
