import type {
  EmailProvider,
  ProviderErrorCode,
  SmtpTlsMode,
} from '@coldreach/shared';

export interface OAuthCredentialsPayload {
  kind: 'oauth';
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  tokenType?: string;
}

export interface SmtpCredentialsPayload {
  kind: 'smtp';
  host: string;
  port: number;
  username: string;
  password: string;
  tlsMode: SmtpTlsMode;
}

export type ProviderCredentialsPayload =
  | OAuthCredentialsPayload
  | SmtpCredentialsPayload;

export interface SendEmailMessageInput {
  fromEmail: string;
  fromName?: string;
  toEmail: string;
  subject: string;
  textBody: string;
  htmlBody?: string;
  replyTo?: string;
  inReplyTo?: string;
  references?: string;
}

export interface SendEmailMessageResult {
  providerMessageId: string;
  acceptedAt: string;
}

export interface ProviderAccountInfo {
  emailAddress: string;
  displayName?: string;
  quotaHint?: string;
}

export interface ProviderConnectionCheck {
  connected: boolean;
  accountInfo?: ProviderAccountInfo;
  refreshedCredentials?: OAuthCredentialsPayload;
  errorCode?: ProviderErrorCode;
  errorMessage?: string;
}

export interface ProviderQuotaInfo {
  provider: EmailProvider;
  dailyQuotaHint?: number;
  rateLimited: boolean;
  retryAfterSeconds?: number;
}

export class ProviderNormalizedError extends Error {
  public readonly code: ProviderErrorCode;
  public readonly retryable: boolean;
  public readonly retryAfterSeconds: number | undefined;

  constructor(
    code: ProviderErrorCode,
    message: string,
    options?: { retryable?: boolean; retryAfterSeconds?: number },
  ) {
    super(message);
    this.name = 'ProviderNormalizedError';
    this.code = code;
    this.retryable = options?.retryable ?? false;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

export interface EmailProviderAdapter {
  readonly provider: EmailProvider;
  getAuthorizationUrl?(state: string): string;
  exchangeCode?(code: string): Promise<{
    credentials: OAuthCredentialsPayload;
    scopes: string[];
    accountInfo: ProviderAccountInfo;
  }>;
  refreshToken?(
    credentials: OAuthCredentialsPayload,
  ): Promise<OAuthCredentialsPayload>;
  revokeCredentials?(credentials: ProviderCredentialsPayload): Promise<void>;
  checkConnection(
    credentials: ProviderCredentialsPayload,
  ): Promise<ProviderConnectionCheck>;
  fetchAccountInfo(
    credentials: ProviderCredentialsPayload,
  ): Promise<ProviderAccountInfo>;
  getQuotaStatus(
    credentials: ProviderCredentialsPayload,
  ): Promise<ProviderQuotaInfo>;
  sendMessage(
    credentials: ProviderCredentialsPayload,
    message: SendEmailMessageInput,
  ): Promise<SendEmailMessageResult>;
  normalizeError(error: unknown): ProviderNormalizedError;
}
