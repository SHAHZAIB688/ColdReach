import { Injectable, Optional } from '@nestjs/common';
import type { EmailProvider, ProviderErrorCode, SmtpTlsMode } from '@coldreach/shared';
import nodemailer from 'nodemailer';

import {
  decryptJsonCredential,
  encryptJsonCredential,
  resolveEncryptionKey,
} from '../common/credential-cipher.js';
import { PrismaService } from '../common/prisma.service.js';
import { env } from '../config/env.js';

export interface OAuthCredentials {
  kind: 'oauth';
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  tokenType?: string;
}

export interface SmtpCredentials {
  kind: 'smtp';
  host: string;
  port: number;
  username: string;
  password: string;
  tlsMode: SmtpTlsMode;
}

export type StoredCredentials = OAuthCredentials | SmtpCredentials;

export interface DispatchSendInput {
  accountId: string;
  workspaceId: string;
  provider: EmailProvider;
  fromEmail: string;
  fromName: string | null;
  toEmail: string;
  subject: string;
  textBody: string;
  htmlBody?: string | null;
  credentialsCiphertext: Uint8Array | Buffer;
  credentialsNonce: Uint8Array | Buffer;
}

export interface DispatchSendResult {
  providerMessageId: string;
  acceptedAt: string;
}

export class WorkerProviderError extends Error {
  public readonly code: ProviderErrorCode;
  public readonly retryable: boolean;
  public readonly retryAfterSeconds: number | undefined;

  constructor(
    code: ProviderErrorCode,
    message: string,
    options?: { retryable?: boolean; retryAfterSeconds?: number },
  ) {
    super(message);
    this.name = 'WorkerProviderError';
    this.code = code;
    this.retryable = options?.retryable ?? false;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

export type ProviderSendDelegate = (
  credentials: StoredCredentials,
  input: DispatchSendInput,
) => Promise<DispatchSendResult>;

@Injectable()
export class ProviderDispatcherService {
  private readonly encryptionKey: Buffer;
  private readonly fetchFn: typeof fetch;
  private readonly customDelegate: ProviderSendDelegate | undefined;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() options?: {
      fetchFn?: typeof fetch;
      customDelegate?: ProviderSendDelegate;
    },
  ) {
    this.encryptionKey = resolveEncryptionKey(
      env.CREDENTIALS_ENCRYPTION_KEY,
      env.NODE_ENV,
    );
    this.fetchFn = options?.fetchFn ?? fetch;
    this.customDelegate = options?.customDelegate;
  }

  async send(input: DispatchSendInput): Promise<DispatchSendResult> {
    const credentials = decryptJsonCredential<StoredCredentials>(
      input.credentialsCiphertext,
      input.credentialsNonce,
      this.encryptionKey,
    );

    if (this.customDelegate) {
      return this.customDelegate(credentials, input);
    }

    if (input.provider === 'GMAIL') {
      return this.sendViaGmail(credentials, input);
    }
    if (input.provider === 'MICROSOFT') {
      return this.sendViaMicrosoft(credentials, input);
    }
    return this.sendViaSmtp(credentials, input);
  }

  private async ensureFreshOAuth(
    credentials: StoredCredentials,
    input: DispatchSendInput,
  ): Promise<OAuthCredentials> {
    if (credentials.kind !== 'oauth') {
      throw new WorkerProviderError('INVALID_CONFIG', 'Expected OAuth credentials.');
    }

    const exp = credentials.expiresAt ? Date.parse(credentials.expiresAt) : NaN;
    const isExpiring = !Number.isNaN(exp) && exp <= Date.now() + 60_000;
    if (!isExpiring || !credentials.refreshToken) {
      return credentials;
    }

    const refreshed =
      input.provider === 'GMAIL'
        ? await this.refreshGoogleToken(credentials.refreshToken)
        : await this.refreshMicrosoftToken(credentials.refreshToken);

    const encrypted = encryptJsonCredential(refreshed, this.encryptionKey);
    await this.prisma.client.emailAccount.update({
      where: {
        id_workspaceId: {
          id: input.accountId,
          workspaceId: input.workspaceId,
        },
      },
      data: {
        credentialsCiphertext: Uint8Array.from(encrypted.ciphertext),
        credentialsNonce: Uint8Array.from(encrypted.nonce),
        credentialsKeyVersion: encrypted.keyVersion,
        credentialExpiresAt: refreshed.expiresAt
          ? new Date(refreshed.expiresAt)
          : null,
      },
    });

    return refreshed;
  }

  private async refreshGoogleToken(
    refreshToken: string,
  ): Promise<OAuthCredentials> {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      throw new WorkerProviderError(
        'INVALID_CONFIG',
        'Google OAuth client credentials are not configured.',
      );
    }

    const res = await this.fetchFn('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }).toString(),
    });

    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
    };

    if (!res.ok || !json.access_token) {
      throw new WorkerProviderError(
        'AUTH_REVOKED',
        'Gmail token refresh failed; account must be reconnected.',
      );
    }

    return {
      kind: 'oauth',
      accessToken: json.access_token,
      refreshToken,
      ...(json.expires_in
        ? {
            expiresAt: new Date(Date.now() + json.expires_in * 1000).toISOString(),
          }
        : {}),
    };
  }

  private async refreshMicrosoftToken(
    refreshToken: string,
  ): Promise<OAuthCredentials> {
    if (!env.MICROSOFT_CLIENT_ID || !env.MICROSOFT_CLIENT_SECRET) {
      throw new WorkerProviderError(
        'INVALID_CONFIG',
        'Microsoft OAuth client credentials are not configured.',
      );
    }

    const res = await this.fetchFn(
      `https://login.microsoftonline.com/${encodeURIComponent(env.MICROSOFT_TENANT_ID)}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: env.MICROSOFT_CLIENT_ID,
          client_secret: env.MICROSOFT_CLIENT_SECRET,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
          scope: 'offline_access User.Read Mail.Send',
        }).toString(),
      },
    );

    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };

    if (!res.ok || !json.access_token) {
      throw new WorkerProviderError(
        'AUTH_REVOKED',
        'Microsoft token refresh failed; account must be reconnected.',
      );
    }

    return {
      kind: 'oauth',
      accessToken: json.access_token,
      refreshToken: json.refresh_token ?? refreshToken,
      ...(json.expires_in
        ? {
            expiresAt: new Date(Date.now() + json.expires_in * 1000).toISOString(),
          }
        : {}),
    };
  }

  private async sendViaGmail(
    credentials: StoredCredentials,
    input: DispatchSendInput,
  ): Promise<DispatchSendResult> {
    const oauth = await this.ensureFreshOAuth(credentials, input);
    const mime = [
      `From: ${input.fromName ? `"${input.fromName}" <${input.fromEmail}>` : input.fromEmail}`,
      `To: ${input.toEmail}`,
      `Subject: ${input.subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      input.textBody,
    ].join('\r\n');

    const raw = Buffer.from(mime, 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const res = await this.fetchFn(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${oauth.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw }),
      },
    );

    const json = (await res.json().catch(() => ({}))) as {
      id?: string;
      error?: { message?: string };
    };

    if (!res.ok || !json.id) {
      if (res.status === 401) {
        throw new WorkerProviderError('AUTH_REVOKED', 'Gmail authorization revoked.');
      }
      if (res.status === 429) {
        const retryAfter = Number.parseInt(res.headers.get('retry-after') ?? '', 10);
        throw new WorkerProviderError('RATE_LIMITED', 'Gmail API rate limited.', {
          retryable: true,
          ...(Number.isFinite(retryAfter) ? { retryAfterSeconds: retryAfter } : {}),
        });
      }
      if (res.status >= 500) {
        throw new WorkerProviderError('TRANSIENT_NETWORK', 'Gmail transient error.', {
          retryable: true,
        });
      }
      throw new WorkerProviderError(
        'UNKNOWN',
        json.error?.message ?? 'Gmail send failed.',
      );
    }

    return {
      providerMessageId: json.id,
      acceptedAt: new Date().toISOString(),
    };
  }

  private async sendViaMicrosoft(
    credentials: StoredCredentials,
    input: DispatchSendInput,
  ): Promise<DispatchSendResult> {
    const oauth = await this.ensureFreshOAuth(credentials, input);
    const res = await this.fetchFn('https://graph.microsoft.com/v1.0/me/sendMail', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${oauth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: {
          subject: input.subject,
          body: {
            contentType: input.htmlBody ? 'HTML' : 'Text',
            content: input.htmlBody ?? input.textBody,
          },
          toRecipients: [{ emailAddress: { address: input.toEmail } }],
        },
        saveToSentItems: true,
      }),
    });

    if (!res.ok) {
      if (res.status === 401) {
        throw new WorkerProviderError(
          'AUTH_REVOKED',
          'Microsoft authorization revoked.',
        );
      }
      if (res.status === 429) {
        const retryAfter = Number.parseInt(res.headers.get('retry-after') ?? '', 10);
        throw new WorkerProviderError(
          'RATE_LIMITED',
          'Microsoft Graph rate limited.',
          {
            retryable: true,
            ...(Number.isFinite(retryAfter) ? { retryAfterSeconds: retryAfter } : {}),
          },
        );
      }
      if (res.status >= 500) {
        throw new WorkerProviderError(
          'TRANSIENT_NETWORK',
          'Microsoft Graph transient error.',
          { retryable: true },
        );
      }
      throw new WorkerProviderError('UNKNOWN', 'Microsoft Graph send failed.');
    }

    return {
      providerMessageId:
        res.headers.get('request-id') ?? `ms-${Date.now().toString(36)}`,
      acceptedAt: new Date().toISOString(),
    };
  }

  private async sendViaSmtp(
    credentials: StoredCredentials,
    input: DispatchSendInput,
  ): Promise<DispatchSendResult> {
    if (credentials.kind !== 'smtp') {
      throw new WorkerProviderError('INVALID_CONFIG', 'Expected SMTP credentials.');
    }

    const transport = nodemailer.createTransport({
      host: credentials.host,
      port: credentials.port,
      secure: credentials.tlsMode === 'TLS',
      requireTLS: credentials.tlsMode === 'STARTTLS',
      ignoreTLS: credentials.tlsMode === 'NONE',
      auth: {
        user: credentials.username,
        pass: credentials.password,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
    });

    try {
      const info = await transport.sendMail({
        from: input.fromName
          ? `"${input.fromName}" <${input.fromEmail}>`
          : input.fromEmail,
        to: input.toEmail,
        subject: input.subject,
        text: input.textBody,
        ...(input.htmlBody ? { html: input.htmlBody } : {}),
      });
      return {
        providerMessageId: info.messageId,
        acceptedAt: new Date().toISOString(),
      };
    } catch (error) {
      const err = error as { code?: string; responseCode?: number; message?: string };
      if (err.code === 'EAUTH' || err.responseCode === 535) {
        throw new WorkerProviderError('AUTH_REVOKED', 'SMTP authentication failed.');
      }
      if (err.responseCode === 421 || err.responseCode === 450 || err.responseCode === 451) {
        throw new WorkerProviderError('RATE_LIMITED', 'SMTP server rate-limited.', {
          retryable: true,
          retryAfterSeconds: 60,
        });
      }
      if (err.code === 'ETIMEDOUT' || err.code === 'ECONNREFUSED') {
        throw new WorkerProviderError('TRANSIENT_NETWORK', err.message ?? 'SMTP network error.', {
          retryable: true,
        });
      }
      throw new WorkerProviderError('UNKNOWN', err.message ?? 'SMTP send failed.');
    } finally {
      transport.close();
    }
  }
}
