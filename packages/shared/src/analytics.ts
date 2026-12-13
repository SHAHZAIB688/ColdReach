import type { CampaignStatus } from './campaign.js';
import type { EmailAccountStatus, EmailProvider } from './email-account.js';

export type AnalyticsDateRange = '7D' | '30D' | '90D';

export interface AnalyticsOverviewSummary {
  queued: number;
  acceptedByProvider: number;
  confirmedDeliveries: number;
  bounced: number;
  failed: number;
  replied: number;
  unsubscribed: number;
  replyRatePercent: number;
  bounceRatePercent: number;
  deliverySemanticsNote: string;
}

export interface DailyActivityPoint {
  date: string;
  queued: number;
  acceptedByProvider: number;
  confirmedDeliveries: number;
  replied: number;
  bounced: number;
  failed: number;
}

export interface CampaignAnalyticsRow {
  campaignId: string;
  name: string;
  status: CampaignStatus;
  enrolledLeads: number;
  queued: number;
  acceptedByProvider: number;
  confirmedDeliveries: number;
  replied: number;
  bounced: number;
  failed: number;
  replyRatePercent: number;
}

export interface SendingAccountAnalyticsRow {
  accountId: string;
  emailAddress: string;
  provider: EmailProvider;
  status: EmailAccountStatus;
  acceptedByProvider: number;
  bounced: number;
  failed: number;
}

export interface AnalyticsDashboardResponse {
  range: AnalyticsDateRange;
  fromIso: string;
  toIso: string;
  overview: AnalyticsOverviewSummary;
  dailyActivity: DailyActivityPoint[];
  campaigns: CampaignAnalyticsRow[];
  sendingAccounts: SendingAccountAnalyticsRow[];
}
