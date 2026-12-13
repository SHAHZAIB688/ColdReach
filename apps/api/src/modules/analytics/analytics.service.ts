import { Injectable } from '@nestjs/common';
import type {
  AnalyticsDashboardResponse,
  AnalyticsDateRange,
  CampaignAnalyticsRow,
  CampaignStatus,
  DailyActivityPoint,
  EmailAccountStatus,
  EmailProvider,
  SendingAccountAnalyticsRow,
} from '@coldreach/shared';

import { PrismaService } from '../../common/prisma/prisma.service.js';

const DELIVERY_SEMANTICS_NOTE =
  'Accepted by provider means the sending API/SMTP server accepted the message; Confirmed deliveries reflect explicit provider delivery receipts. Tracking pixels are not used as proof that a recipient read an email.';

function getDaysForRange(range: AnalyticsDateRange): number {
  if (range === '30D') return 30;
  if (range === '90D') return 90;
  return 7;
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(
    workspaceId: string,
    range: AnalyticsDateRange = '7D',
  ): Promise<AnalyticsDashboardResponse> {
    const days = getDaysForRange(range);
    const toDate = new Date();
    const fromDate = new Date(toDate.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
    fromDate.setUTCHours(0, 0, 0, 0);

    const [events, campaigns, accounts, unsubscribedLeadsCount] =
      await Promise.all([
        this.prisma.client.emailEvent.findMany({
          where: {
            workspaceId,
            occurredAt: { gte: fromDate, lte: toDate },
          },
          select: {
            type: true,
            occurredAt: true,
            metadata: true,
            emailJob: {
              select: {
                campaignId: true,
                emailAccountId: true,
              },
            },
          },
        }),
        this.prisma.client.campaign.findMany({
          where: { workspaceId },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            name: true,
            status: true,
            _count: { select: { leads: true } },
          },
        }),
        this.prisma.client.emailAccount.findMany({
          where: { workspaceId },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            emailAddress: true,
            provider: true,
            status: true,
          },
        }),
        this.prisma.client.lead.count({
          where: {
            workspaceId,
            status: 'UNSUBSCRIBED',
            updatedAt: { gte: fromDate, lte: toDate },
          },
        }),
      ]);

    const dailyMap = new Map<string, DailyActivityPoint>();
    for (let i = 0; i < days; i += 1) {
      const d = new Date(fromDate.getTime() + i * 24 * 60 * 60 * 1000);
      const key = toUtcDateKey(d);
      dailyMap.set(key, {
        date: key,
        queued: 0,
        acceptedByProvider: 0,
        confirmedDeliveries: 0,
        replied: 0,
        bounced: 0,
        failed: 0,
      });
    }

    const campaignBuckets = new Map<string, CampaignAnalyticsRow>();
    for (const c of campaigns) {
      campaignBuckets.set(c.id, {
        campaignId: c.id,
        name: c.name,
        status: c.status as CampaignStatus,
        enrolledLeads: c._count.leads,
        queued: 0,
        acceptedByProvider: 0,
        confirmedDeliveries: 0,
        replied: 0,
        bounced: 0,
        failed: 0,
        replyRatePercent: 0,
      });
    }

    const accountBuckets = new Map<string, SendingAccountAnalyticsRow>();
    for (const a of accounts) {
      accountBuckets.set(a.id, {
        accountId: a.id,
        emailAddress: a.emailAddress,
        provider: a.provider as EmailProvider,
        status: a.status as EmailAccountStatus,
        acceptedByProvider: 0,
        bounced: 0,
        failed: 0,
      });
    }

    let queued = 0;
    let acceptedByProvider = 0;
    let confirmedDeliveries = 0;
    let bounced = 0;
    let failed = 0;
    let replied = 0;
    let complained = 0;

    for (const evt of events) {
      const dateKey = toUtcDateKey(evt.occurredAt);
      const dayPoint = dailyMap.get(dateKey);
      const meta =
        evt.metadata && typeof evt.metadata === 'object' && !Array.isArray(evt.metadata)
          ? (evt.metadata as Record<string, unknown>)
          : null;
      const campaignId =
        evt.emailJob?.campaignId ??
        (typeof meta?.campaignId === 'string' ? meta.campaignId : null);
      const accountId =
        evt.emailJob?.emailAccountId ??
        (typeof meta?.emailAccountId === 'string' ? meta.emailAccountId : null);

      const campRow = campaignId ? campaignBuckets.get(campaignId) : undefined;
      const accRow = accountId ? accountBuckets.get(accountId) : undefined;

      switch (evt.type) {
        case 'QUEUED':
          queued += 1;
          if (dayPoint) dayPoint.queued += 1;
          if (campRow) campRow.queued += 1;
          break;
        case 'ACCEPTED':
        case 'SENT':
          acceptedByProvider += 1;
          if (dayPoint) dayPoint.acceptedByProvider += 1;
          if (campRow) campRow.acceptedByProvider += 1;
          if (accRow) accRow.acceptedByProvider += 1;
          break;
        case 'DELIVERED':
          confirmedDeliveries += 1;
          if (dayPoint) dayPoint.confirmedDeliveries += 1;
          if (campRow) campRow.confirmedDeliveries += 1;
          break;
        case 'REPLIED':
          replied += 1;
          if (dayPoint) dayPoint.replied += 1;
          if (campRow) campRow.replied += 1;
          break;
        case 'BOUNCED':
          bounced += 1;
          if (dayPoint) dayPoint.bounced += 1;
          if (campRow) campRow.bounced += 1;
          if (accRow) accRow.bounced += 1;
          break;
        case 'FAILED':
          failed += 1;
          if (dayPoint) dayPoint.failed += 1;
          if (campRow) campRow.failed += 1;
          if (accRow) accRow.failed += 1;
          break;
        case 'COMPLAINED':
          complained += 1;
          break;
        default:
          break;
      }
    }

    const campaignRows = Array.from(campaignBuckets.values()).map((row) => ({
      ...row,
      replyRatePercent:
        row.acceptedByProvider > 0
          ? Number(((row.replied / row.acceptedByProvider) * 100).toFixed(1))
          : 0,
    }));

    const replyRatePercent =
      acceptedByProvider > 0
        ? Number(((replied / acceptedByProvider) * 100).toFixed(1))
        : 0;
    const bounceRatePercent =
      acceptedByProvider > 0
        ? Number(((bounced / acceptedByProvider) * 100).toFixed(1))
        : 0;

    return {
      range,
      fromIso: fromDate.toISOString(),
      toIso: toDate.toISOString(),
      overview: {
        queued,
        acceptedByProvider,
        confirmedDeliveries,
        bounced,
        failed,
        replied,
        unsubscribed: Math.max(unsubscribedLeadsCount, complained),
        replyRatePercent,
        bounceRatePercent,
        deliverySemanticsNote: DELIVERY_SEMANTICS_NOTE,
      },
      dailyActivity: Array.from(dailyMap.values()),
      campaigns: campaignRows,
      sendingAccounts: Array.from(accountBuckets.values()),
    };
  }
}
