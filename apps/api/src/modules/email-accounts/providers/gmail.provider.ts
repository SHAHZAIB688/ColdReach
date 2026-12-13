import { Injectable, Optional } from '@nestjs/common';

import { env } from '../../../config/env.js';
import {
  ProviderNormalizedError,
  type EmailProviderAdapter,
  type OAuthCredentialsPayload,
  type ProviderAccountInfo,
  type ProviderConnectionCheck,
  type ProviderCredentialsPayload,
  type ProviderQuotaInfo,
  type SendEmailMessageInput,
  type SendEmailMessageResult,
} from './provider.types.js';

export const GMAIL_MIN_SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/userinfo.email',
];

export interface GmailOAuthConfig {
  clientId: string | undefined;
  clientSecret: string | undefined;
  redirectUri: string | undefined;
}

function isTokenExpiring(expiresAt?: string): boolean {
  if (!expiresAt) return false;
  const ts = Date.parse(expiresAt);
  if (Number.isNaN(ts)) return false;
  return ts <= Date.now() + 60_000;
}

function encodeBase64Url(input: string): string {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

@Injectable()
export class GmailProviderAdapter implements EmailProviderAdapter {
  public readonly provider = 'GMAIL' as const;
  private readonly config: GmailOAuthConfig;
  private readonly fetchFn: typeof fetch;

  constructor(
    @Optional() config?: GmailOAuthConfig,
    @Optional() fetchFn: typeof fetch = fetch,
  ) {
    this.config = config ?? {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      redirectUri: env.GOOGLE_REDIRECT_URI,
    };
    this.fetchFn = fetchFn;
  }

  private assertConfigured(): {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  } {
    if (
      !this.config.clientId ||
      !this.config.clientSecret ||
      !this.config.redirectUri
    ) {
      throw new ProviderNormalizedError(
        'INVALID_CONFIG',
        'Gmail OAuth credentials are not configured on the server.',
      );
    }
    return {
      clientId: this.config.clientId,
      clientSecret: this.config.clientSecret,
      redirectUri: this.config.redirectUri,
    };
  }

  getAuthorizationUrl(state: string): string {
    const { clientId, redirectUri } = this.assertConfigured();
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: GMAIL_MIN_SCOPES.join(' '),
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async exchangeCode(code: string): Promise<{
    credentials: OAuthCredentialsPayload;
    scopes: string[];
    accountInfo: ProviderAccountInfo;
  }> {
    const { clientId, clientSecret, redirectUri } = this.assertConfigured();
    const tokenRes = await this.fetchFn('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
    });

    const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
      token_type?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenRes.ok || !tokenJson.access_token) {
      throw this.normalizeHttpError(tokenRes.status, tokenJson);
    }

    const credentials: OAuthCredentialsPayload = {
      kind: 'oauth',
      accessToken: tokenJson.access_token,
      ...(tokenJson.refresh_token ? { refreshToken: tokenJson.refresh_token } : {}),
      ...(tokenJson.expires_in
        ? {
            expiresAt: new Date(
              Date.now() + tokenJson.expires_in * 1000,
            ).toISOString(),
          }
        : {}),
      ...(tokenJson.token_type ? { tokenType: tokenJson.token_type } : {}),
    };

    const accountInfo = await this.fetchAccountInfo(credentials);
    const scopes = tokenJson.scope
      ? tokenJson.scope.split(' ').filter(Boolean)
      : GMAIL_MIN_SCOPES;

    return { credentials, scopes, accountInfo };
  }

  async refreshToken(
    credentials: OAuthCredentialsPayload,
  ): Promise<OAuthCredentialsPayload> {
    if (!credentials.refreshToken) {
      throw new ProviderNormalizedError(
        'AUTH_REVOKED',
        'No refresh token is available; please reconnect your Gmail account.',
      );
    }

    const { clientId, clientSecret } = this.assertConfigured();
    const res = await this.fetchFn('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: credentials.refreshToken,
        grant_type: 'refresh_token',
      }).toString(),
    });

    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      token_type?: string;
      error?: string;
      error_description?: string;
    };

    if (!res.ok || !json.access_token) {
      throw this.normalizeHttpError(res.status, json);
    }

    return {
      kind: 'oauth',
      accessToken: json.access_token,
      refreshToken: credentials.refreshToken,
      ...(json.expires_in
        ? {
            expiresAt: new Date(Date.now() + json.expires_in * 1000).toISOString(),
          }
        : {}),
      ...(json.token_type ? { tokenType: json.token_type } : {}),
    };
  }

  async revokeCredentials(credentials: ProviderCredentialsPayload): Promise<void> {
    if (credentials.kind !== 'oauth') return;
    const token = credentials.refreshToken ?? credentials.accessToken;
    if (!token) return;

    await this.fetchFn(
      `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`,
      { method: 'POST' },
    ).catch(() => undefined);
  }

  private async ensureFreshOAuth(
    credentials: ProviderCredentialsPayload,
  ): Promise<{
    oauth: OAuthCredentialsPayload;
    refreshed?: OAuthCredentialsPayload;
  }> {
    if (credentials.kind !== 'oauth') {
      throw new ProviderNormalizedError(
        'INVALID_CONFIG',
        'Expected OAuth credentials for Gmail.',
      );
    }

    if (isTokenExpiring(credentials.expiresAt) && credentials.refreshToken) {
      const refreshed = await this.refreshToken(credentials);
      return { oauth: refreshed, refreshed };
    }

    return { oauth: credentials };
  }

  async fetchAccountInfo(
    credentials: ProviderCredentialsPayload,
  ): Promise<ProviderAccountInfo> {
    const { oauth } = await this.ensureFreshOAuth(credentials);
    const res = await this.fetchFn(
      'https://www.googleapis.com/oauth2/v2/userinfo',
      {
        headers: { Authorization: `Bearer ${oauth.accessToken}` },
      },
    );

    const json = (await res.json().catch(() => ({}))) as {
      email?: string;
      name?: string;
      error?: { message?: string; status?: string };
    };

    if (!res.ok || !json.email) {
      throw this.normalizeHttpError(res.status, json);
    }

    return {
      emailAddress: json.email.toLowerCase(),
      ...(json.name ? { displayName: json.name } : {}),
      quotaHint: 'Gmail API standard daily limit (~500-2,000/day)',
    };
  }

  async checkConnection(
    credentials: ProviderCredentialsPayload,
  ): Promise<ProviderConnectionCheck> {
    try {
      const { oauth, refreshed } = await this.ensureFreshOAuth(credentials);
      const accountInfo = await this.fetchAccountInfo(oauth);
      return {
        connected: true,
        accountInfo,
        ...(refreshed ? { refreshedCredentials: refreshed } : {}),
      };
    } catch (error) {
      const normalized = this.normalizeError(error);
      return {
        connected: false,
        errorCode: normalized.code,
        errorMessage: normalized.message,
      };
    }
  }

  async getQuotaStatus(
    credentials: ProviderCredentialsPayload,
  ): Promise<ProviderQuotaInfo> {
    const check = await this.checkConnection(credentials);
    return {
      provider: 'GMAIL',
      dailyQuotaHint: 500,
      rateLimited:
        check.errorCode === 'RATE_LIMITED' || check.errorCode === 'QUOTA_EXCEEDED',
    };
  }

  async sendMessage(
    credentials: ProviderCredentialsPayload,
    message: SendEmailMessageInput,
  ): Promise<SendEmailMessageResult> {
    const { oauth } = await this.ensureFreshOAuth(credentials);
    const mimeLines = [
      `From: ${message.fromName ? `"${message.fromName}" <${message.fromEmail}>` : message.fromEmail}`,
      `To: ${message.toEmail}`,
      `Subject: ${message.subject}`,
      ...(message.replyTo ? [`Reply-To: ${message.replyTo}`] : []),
      ...(message.inReplyTo ? [`In-Reply-To: ${message.inReplyTo}`] : []),
      ...(message.references ? [`References: ${message.references}`] : []),
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      message.textBody,
    ];

    const raw = encodeBase64Url(mimeLines.join('\r\n'));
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
      throw this.normalizeHttpError(
        res.status,
        json,
        res.headers.get('retry-after'),
      );
    }

    return {
      providerMessageId: json.id,
      acceptedAt: new Date().toISOString(),
    };
  }

  private normalizeHttpError(
    status: number,
    body: {
      error?: string | { message?: string };
      error_description?: string;
    },
    retryAfterHeader?: string | null,
  ): ProviderNormalizedError {
    const rawError =
      typeof body.error === 'string'
        ? body.error
        : body.error?.message ?? body.error_description ?? 'Gmail API error.';
    const retryAfterSeconds = retryAfterHeader
      ? Number.parseInt(retryAfterHeader, 10) || undefined
      : undefined;

    if (
      status === 401 ||
      rawError.includes('invalid_grant') ||
      rawError.includes('invalid_token')
    ) {
      return new ProviderNormalizedError(
        'AUTH_REVOKED',
        'Gmail authorization expired or was revoked. Please reconnect.',
      );
    }
    if (status === 429) {
      return new ProviderNormalizedError(
        'RATE_LIMITED',
        'Gmail API rate limit reached.',
        {
          retryable: true,
          ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
        },
      );
    }
    if (status === 403 && rawError.toLowerCase().includes('quota')) {
      return new ProviderNormalizedError(
        'QUOTA_EXCEEDED',
        'Gmail daily sending quota exceeded.',
      );
    }
    if (status >= 500) {
      return new ProviderNormalizedError(
        'TRANSIENT_NETWORK',
        'Temporary Gmail service error.',
        { retryable: true },
      );
    }
    return new ProviderNormalizedError('UNKNOWN', rawError);
  }

  normalizeError(error: unknown): ProviderNormalizedError {
    if (error instanceof ProviderNormalizedError) {
      return error;
    }
    if (error instanceof Error) {
      return new ProviderNormalizedError('TRANSIENT_NETWORK', error.message, {
        retryable: true,
      });
    }
    return new ProviderNormalizedError('UNKNOWN', 'Unknown Gmail provider error.');
  }
}
