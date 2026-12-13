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

export const MICROSOFT_MIN_SCOPES = ['offline_access', 'User.Read', 'Mail.Send'];

export interface MicrosoftOAuthConfig {
  clientId: string | undefined;
  clientSecret: string | undefined;
  redirectUri: string | undefined;
  tenantId: string;
}

function isTokenExpiring(expiresAt?: string): boolean {
  if (!expiresAt) return false;
  const ts = Date.parse(expiresAt);
  if (Number.isNaN(ts)) return false;
  return ts <= Date.now() + 60_000;
}

@Injectable()
export class MicrosoftProviderAdapter implements EmailProviderAdapter {
  public readonly provider = 'MICROSOFT' as const;
  private readonly config: MicrosoftOAuthConfig;
  private readonly fetchFn: typeof fetch;

  constructor(
    @Optional() config?: MicrosoftOAuthConfig,
    @Optional() fetchFn: typeof fetch = fetch,
  ) {
    this.config = config ?? {
      clientId: env.MICROSOFT_CLIENT_ID,
      clientSecret: env.MICROSOFT_CLIENT_SECRET,
      redirectUri: env.MICROSOFT_REDIRECT_URI,
      tenantId: env.MICROSOFT_TENANT_ID,
    };
    this.fetchFn = fetchFn;
  }

  private assertConfigured(): {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
    tenantId: string;
  } {
    if (
      !this.config.clientId ||
      !this.config.clientSecret ||
      !this.config.redirectUri
    ) {
      throw new ProviderNormalizedError(
        'INVALID_CONFIG',
        'Microsoft OAuth credentials are not configured on the server.',
      );
    }
    return {
      clientId: this.config.clientId,
      clientSecret: this.config.clientSecret,
      redirectUri: this.config.redirectUri,
      tenantId: this.config.tenantId || 'common',
    };
  }

  getAuthorizationUrl(state: string): string {
    const { clientId, redirectUri, tenantId } = this.assertConfigured();
    const params = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      response_mode: 'query',
      scope: MICROSOFT_MIN_SCOPES.join(' '),
      prompt: 'consent',
      state,
    });
    return `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/authorize?${params.toString()}`;
  }

  async exchangeCode(code: string): Promise<{
    credentials: OAuthCredentialsPayload;
    scopes: string[];
    accountInfo: ProviderAccountInfo;
  }> {
    const { clientId, clientSecret, redirectUri, tenantId } =
      this.assertConfigured();
    const res = await this.fetchFn(
      `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          scope: MICROSOFT_MIN_SCOPES.join(' '),
        }).toString(),
      },
    );

    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
      token_type?: string;
      error?: string;
      error_description?: string;
    };

    if (!res.ok || !json.access_token) {
      throw this.normalizeHttpError(res.status, json);
    }

    const credentials: OAuthCredentialsPayload = {
      kind: 'oauth',
      accessToken: json.access_token,
      ...(json.refresh_token ? { refreshToken: json.refresh_token } : {}),
      ...(json.expires_in
        ? {
            expiresAt: new Date(Date.now() + json.expires_in * 1000).toISOString(),
          }
        : {}),
      ...(json.token_type ? { tokenType: json.token_type } : {}),
    };

    const accountInfo = await this.fetchAccountInfo(credentials);
    const scopes = json.scope
      ? json.scope.split(' ').filter(Boolean)
      : MICROSOFT_MIN_SCOPES;

    return { credentials, scopes, accountInfo };
  }

  async refreshToken(
    credentials: OAuthCredentialsPayload,
  ): Promise<OAuthCredentialsPayload> {
    if (!credentials.refreshToken) {
      throw new ProviderNormalizedError(
        'AUTH_REVOKED',
        'No refresh token is available; please reconnect your Microsoft account.',
      );
    }

    const { clientId, clientSecret, tenantId } = this.assertConfigured();
    const res = await this.fetchFn(
      `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: credentials.refreshToken,
          grant_type: 'refresh_token',
          scope: MICROSOFT_MIN_SCOPES.join(' '),
        }).toString(),
      },
    );

    const json = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      refresh_token?: string;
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
      refreshToken: json.refresh_token ?? credentials.refreshToken,
      ...(json.expires_in
        ? {
            expiresAt: new Date(Date.now() + json.expires_in * 1000).toISOString(),
          }
        : {}),
      ...(json.token_type ? { tokenType: json.token_type } : {}),
    };
  }

  async revokeCredentials(): Promise<void> {
    // Microsoft Graph tokens are cleared locally; tenant-wide session revocation
    // is not performed automatically to avoid signing the user out of M365.
    return Promise.resolve();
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
        'Expected OAuth credentials for Microsoft.',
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
    const res = await this.fetchFn('https://graph.microsoft.com/v1.0/me', {
      headers: { Authorization: `Bearer ${oauth.accessToken}` },
    });

    const json = (await res.json().catch(() => ({}))) as {
      mail?: string;
      userPrincipalName?: string;
      displayName?: string;
      error?: { code?: string; message?: string };
    };

    const email = json.mail || json.userPrincipalName;
    if (!res.ok || !email) {
      throw this.normalizeHttpError(res.status, json);
    }

    return {
      emailAddress: email.toLowerCase(),
      ...(json.displayName ? { displayName: json.displayName } : {}),
      quotaHint: 'Microsoft 365 Exchange Online sending limits apply',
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
      provider: 'MICROSOFT',
      dailyQuotaHint: 1000,
      rateLimited:
        check.errorCode === 'RATE_LIMITED' || check.errorCode === 'QUOTA_EXCEEDED',
    };
  }

  async sendMessage(
    credentials: ProviderCredentialsPayload,
    message: SendEmailMessageInput,
  ): Promise<SendEmailMessageResult> {
    const { oauth } = await this.ensureFreshOAuth(credentials);
    const res = await this.fetchFn('https://graph.microsoft.com/v1.0/me/sendMail', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${oauth.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: {
          subject: message.subject,
          body: {
            contentType: message.htmlBody ? 'HTML' : 'Text',
            content: message.htmlBody ?? message.textBody,
          },
          toRecipients: [{ emailAddress: { address: message.toEmail } }],
          ...(message.replyTo
            ? { replyTo: [{ emailAddress: { address: message.replyTo } }] }
            : {}),
        },
        saveToSentItems: true,
      }),
    });

    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as {
        error?: { code?: string; message?: string };
      };
      throw this.normalizeHttpError(
        res.status,
        json,
        res.headers.get('retry-after'),
      );
    }

    return {
      providerMessageId:
        res.headers.get('request-id') ?? `ms-${Date.now().toString(36)}`,
      acceptedAt: new Date().toISOString(),
    };
  }

  private normalizeHttpError(
    status: number,
    body: {
      error?: string | { code?: string; message?: string };
      error_description?: string;
    },
    retryAfterHeader?: string | null,
  ): ProviderNormalizedError {
    const rawError =
      typeof body.error === 'string'
        ? body.error
        : body.error?.message ?? body.error_description ?? 'Microsoft Graph error.';
    const retryAfterSeconds = retryAfterHeader
      ? Number.parseInt(retryAfterHeader, 10) || undefined
      : undefined;

    if (
      status === 401 ||
      rawError.includes('invalid_grant') ||
      rawError.includes('InvalidAuthenticationToken')
    ) {
      return new ProviderNormalizedError(
        'AUTH_REVOKED',
        'Microsoft authorization expired or was revoked. Please reconnect.',
      );
    }
    if (status === 429) {
      return new ProviderNormalizedError(
        'RATE_LIMITED',
        'Microsoft Graph rate limit reached.',
        {
          retryable: true,
          ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
        },
      );
    }
    if (status >= 500) {
      return new ProviderNormalizedError(
        'TRANSIENT_NETWORK',
        'Temporary Microsoft Graph service error.',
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
    return new ProviderNormalizedError(
      'UNKNOWN',
      'Unknown Microsoft provider error.',
    );
  }
}
