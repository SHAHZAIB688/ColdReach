export type CampaignStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'ARCHIVED';

export type CampaignLeadStatus =
  | 'PENDING'
  | 'ACTIVE'
  | 'REPLIED'
  | 'COMPLETED'
  | 'BOUNCED'
  | 'UNSUBSCRIBED';

export interface SequenceStepItem {
  id: string;
  position: number;
  delayDays: number;
  subject: string;
  bodyText: string;
  bodyHtml: string | null;
  enabled: boolean;
}

export interface CampaignSummaryItem {
  id: string;
  workspaceId: string;
  name: string;
  status: CampaignStatus;
  leadListId: string | null;
  leadListName: string | null;
  emailAccountId: string | null;
  emailAccountAddress: string | null;
  sendingWindowStart: number;
  sendingWindowEnd: number;
  sendingTimezone: string;
  sendingDays: number[];
  dailyLimit: number;
  scheduledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  stepCount: number;
  leadCount: number;
  sentCount: number;
  repliedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignDetailItem extends CampaignSummaryItem {
  steps: SequenceStepItem[];
}

export interface UpsertSequenceStepInput {
  id?: string;
  position: number;
  delayDays: number;
  subject: string;
  bodyText: string;
  bodyHtml?: string | null;
  enabled: boolean;
}

export interface CreateCampaignRequest {
  name: string;
  leadListId?: string | null;
  emailAccountId?: string | null;
  sendingWindowStart?: number;
  sendingWindowEnd?: number;
  sendingTimezone?: string;
  sendingDays?: number[];
  dailyLimit?: number;
  scheduledAt?: string | null;
  steps?: UpsertSequenceStepInput[];
}

export type UpdateCampaignRequest = Partial<CreateCampaignRequest>;

export interface PreviewEmailRequest {
  subject: string;
  bodyText: string;
  bodyHtml?: string | null;
  leadId?: string;
  sampleData?: {
    firstName?: string;
    lastName?: string;
    company?: string;
    jobTitle?: string;
    email?: string;
  };
}

export interface PreviewEmailResponse {
  subject: string;
  bodyText: string;
  bodyHtml: string | null;
  missingVariables: string[];
}

export interface SendTestEmailRequest {
  emailAccountId: string;
  toEmail: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string | null;
  sampleData?: {
    firstName?: string;
    lastName?: string;
    company?: string;
    jobTitle?: string;
  };
}

export interface CampaignLaunchResult {
  campaign: CampaignDetailItem;
  enrolledLeads: number;
  queuedJobs: number;
  skippedSuppressedOrInvalid: number;
}
