export const QUEUE_NAMES = {
  EMAIL_SENDING: 'email-sending',
  SCHEDULED_EMAILS: 'scheduled-emails',
  EMAIL_VERIFICATION: 'email-verification',
  REPLY_SYNC: 'reply-sync',
  EVENT_PROCESSING: 'event-processing',
  EMAIL_DEAD_LETTER: 'email-dead-letter',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export type EmailJobStatus =
  | 'PENDING'
  | 'SCHEDULED'
  | 'PROCESSING'
  | 'SENT'
  | 'FAILED'
  | 'CANCELLED';

export type EmailEventType =
  | 'QUEUED'
  | 'PROCESSING'
  | 'ACCEPTED'
  | 'SENT'
  | 'DELIVERED'
  | 'OPENED'
  | 'CLICKED'
  | 'REPLIED'
  | 'BOUNCED'
  | 'COMPLAINED'
  | 'FAILED';

export interface EmailSendJobPayload {
  emailJobId: string;
  workspaceId: string;
  emailAccountId: string;
  idempotencyKey: string;
  toEmail: string;
  subject: string;
  textBody: string;
  htmlBody?: string;
  leadId?: string;
}

export interface ScheduledEmailJobPayload {
  emailJobId: string;
  workspaceId: string;
  scheduledAt: string;
}

export interface EmailVerificationJobPayload {
  workspaceId: string;
  leadId: string;
  email: string;
}

export interface ReplySyncJobPayload {
  workspaceId: string;
  emailAccountId: string;
  sinceIso?: string;
}

export interface EmailEventJobPayload {
  workspaceId: string;
  emailJobId?: string;
  emailMessageId?: string;
  providerEventId?: string;
  type: EmailEventType;
  occurredAt: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface DeadLetterJobPayload {
  emailJobId: string;
  workspaceId: string;
  emailAccountId: string | null;
  errorCode: string;
  errorMessage: string;
  attemptsMade: number;
  failedAt: string;
}

export interface UpdateSendingControlsRequest {
  dailySendLimit?: number;
  hourlySendLimit?: number;
  sendingWindowStart?: number;
  sendingWindowEnd?: number;
  sendingTimezone?: string;
  isPaused?: boolean;
}

export interface QueueEmailJobRequest {
  emailAccountId: string;
  toEmail: string;
  subject: string;
  textBody: string;
  htmlBody?: string;
  idempotencyKey: string;
  scheduledAt?: string;
  leadId?: string;
}

export interface EmailJobItem {
  id: string;
  workspaceId: string;
  emailAccountId: string | null;
  toEmail: string | null;
  subject: string | null;
  idempotencyKey: string;
  status: EmailJobStatus;
  scheduledAt: string | null;
  processedAt: string | null;
  deadLetteredAt: string | null;
  attemptCount: number;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}
