import type { EmailProvider } from './email-account.js';
import type { LeadStatus } from './lead.js';

export type ConversationStatus = 'OPEN' | 'CLOSED' | 'ARCHIVED';

export type EmailDirection = 'INBOUND' | 'OUTBOUND';

export type EmailMessageStatus = 'RECEIVED' | 'QUEUED' | 'SENT' | 'FAILED';

export interface ConversationLeadContext {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  companyName: string | null;
  jobTitle: string | null;
  status: LeadStatus;
  tags: string[];
}

export interface ConversationMessageItem {
  id: string;
  direction: EmailDirection;
  status: EmailMessageStatus;
  fromAddress: string;
  toAddress: string;
  subject: string | null;
  textBody: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface ConversationListItem {
  id: string;
  workspaceId: string;
  status: ConversationStatus;
  isRead: boolean;
  subject: string | null;
  campaignId: string | null;
  emailAccountId: string;
  emailAccountAddress: string;
  emailAccountProvider: EmailProvider;
  repliedAt: string | null;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  lead: ConversationLeadContext;
}

export interface ConversationDetailItem extends ConversationListItem {
  messages: ConversationMessageItem[];
}

export interface UpdateConversationRequest {
  status?: ConversationStatus;
  isRead?: boolean;
}

export interface SyncRepliesResponse {
  accountsSynced: number;
  messagesIngested: number;
  repliesMatched: number;
  skippedAccounts: Array<{ emailAddress: string; reason: string }>;
}

export interface ProviderWebhookEventRequest {
  providerEventId: string;
  type: 'DELIVERED' | 'BOUNCED' | 'COMPLAINED' | 'REPLIED' | 'FAILED';
  occurredAt: string;
  emailJobId?: string;
  emailMessageId?: string;
  fromEmail?: string;
  subject?: string;
  textBody?: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface ProviderWebhookEventResponse {
  recorded: boolean;
  deduplicated: boolean;
}
