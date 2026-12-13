export type EmailProvider = 'GMAIL' | 'MICROSOFT' | 'SMTP';

export type EmailAccountStatus =
  | 'PENDING'
  | 'ACTIVE'
  | 'DISCONNECTED'
  | 'ERROR';

export type SmtpTlsMode = 'STARTTLS' | 'TLS' | 'NONE';

export type ProviderErrorCode =
  | 'AUTH_REVOKED'
  | 'QUOTA_EXCEEDED'
  | 'RATE_LIMITED'
  | 'INVALID_CONFIG'
  | 'TRANSIENT_NETWORK'
  | 'UNKNOWN';

export interface EmailAccountItem {
  id: string;
  workspaceId: string;
  provider: EmailProvider;
  emailAddress: string;
  displayName: string | null;
  status: EmailAccountStatus;
  scopes: string[];
  credentialExpiresAt: string | null;
  lastCheckedAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
  dailySendLimit?: number;
  hourlySendLimit?: number;
  sendingWindowStart?: number;
  sendingWindowEnd?: number;
  sendingTimezone?: string;
  isPaused?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StartOAuthResponse {
  authorizationUrl: string;
  provider: Extract<EmailProvider, 'GMAIL' | 'MICROSOFT'>;
}

export interface CompleteOAuthRequest {
  code: string;
  state: string;
}

export interface ConnectSmtpRequest {
  emailAddress: string;
  displayName?: string | null;
  host: string;
  port: number;
  username: string;
  password: string;
  tlsMode: SmtpTlsMode;
}

export interface TestEmailAccountResponse {
  account: EmailAccountItem;
  connected: boolean;
  quotaHint?: string;
  errorCode?: ProviderErrorCode;
  errorMessage?: string;
}
