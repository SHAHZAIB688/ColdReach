import { Injectable, Optional } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';

import {
  ProviderNormalizedError,
  type EmailProviderAdapter,
  type ProviderAccountInfo,
  type ProviderConnectionCheck,
  type ProviderCredentialsPayload,
  type ProviderQuotaInfo,
  type SendEmailMessageInput,
  type SendEmailMessageResult,
  type SmtpCredentialsPayload,
} from './provider.types.js';

export type SmtpTransportFactory = (
  creds: SmtpCredentialsPayload,
) => Pick<Transporter, 'verify' | 'sendMail' | 'close'>;

function defaultTransportFactory(
  creds: SmtpCredentialsPayload,
): Pick<Transporter, 'verify' | 'sendMail' | 'close'> {
  return nodemailer.createTransport({
    host: creds.host,
    port: creds.port,
    secure: creds.tlsMode === 'TLS',
    requireTLS: creds.tlsMode === 'STARTTLS',
    ignoreTLS: creds.tlsMode === 'NONE',
    auth: {
      user: creds.username,
      pass: creds.password,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
  });
}

@Injectable()
export class SmtpProviderAdapter implements EmailProviderAdapter {
  public readonly provider = 'SMTP' as const;
  private readonly createTransport: SmtpTransportFactory;

  constructor(
    @Optional() createTransport: SmtpTransportFactory = defaultTransportFactory,
  ) {
    this.createTransport = createTransport;
  }

  private assertSmtp(
    credentials: ProviderCredentialsPayload,
  ): SmtpCredentialsPayload {
    if (credentials.kind !== 'smtp') {
      throw new ProviderNormalizedError(
        'INVALID_CONFIG',
        'Expected SMTP credentials.',
      );
    }
    return credentials;
  }

  async checkConnection(
    credentials: ProviderCredentialsPayload,
  ): Promise<ProviderConnectionCheck> {
    const smtp = this.assertSmtp(credentials);
    const transport = this.createTransport(smtp);
    try {
      await transport.verify();
      return {
        connected: true,
        accountInfo: {
          emailAddress: smtp.username,
          quotaHint: `SMTP server ${smtp.host}:${smtp.port} (${smtp.tlsMode})`,
        },
      };
    } catch (error) {
      const normalized = this.normalizeError(error);
      return {
        connected: false,
        errorCode: normalized.code,
        errorMessage: normalized.message,
      };
    } finally {
      transport.close();
    }
  }

  async fetchAccountInfo(
    credentials: ProviderCredentialsPayload,
  ): Promise<ProviderAccountInfo> {
    const smtp = this.assertSmtp(credentials);
    return {
      emailAddress: smtp.username,
      quotaHint: `SMTP ${smtp.host}:${smtp.port}`,
    };
  }

  async getQuotaStatus(
    credentials: ProviderCredentialsPayload,
  ): Promise<ProviderQuotaInfo> {
    const check = await this.checkConnection(credentials);
    return {
      provider: 'SMTP',
      rateLimited:
        check.errorCode === 'RATE_LIMITED' || check.errorCode === 'QUOTA_EXCEEDED',
    };
  }

  async sendMessage(
    credentials: ProviderCredentialsPayload,
    message: SendEmailMessageInput,
  ): Promise<SendEmailMessageResult> {
    const smtp = this.assertSmtp(credentials);
    const transport = this.createTransport(smtp);
    try {
      const info = await transport.sendMail({
        from: message.fromName
          ? `"${message.fromName}" <${message.fromEmail}>`
          : message.fromEmail,
        to: message.toEmail,
        subject: message.subject,
        text: message.textBody,
        ...(message.htmlBody ? { html: message.htmlBody } : {}),
        ...(message.replyTo ? { replyTo: message.replyTo } : {}),
        ...(message.inReplyTo ? { inReplyTo: message.inReplyTo } : {}),
        ...(message.references ? { references: message.references } : {}),
      });

      return {
        providerMessageId: info.messageId,
        acceptedAt: new Date().toISOString(),
      };
    } catch (error) {
      throw this.normalizeError(error);
    } finally {
      transport.close();
    }
  }

  normalizeError(error: unknown): ProviderNormalizedError {
    if (error instanceof ProviderNormalizedError) {
      return error;
    }

    const err = error as {
      code?: string;
      responseCode?: number;
      message?: string;
    };
    const code = err?.code ?? '';
    const responseCode = err?.responseCode;
    const msg = err?.message ?? 'SMTP connection error.';

    if (code === 'EAUTH' || responseCode === 535 || responseCode === 534) {
      return new ProviderNormalizedError(
        'AUTH_REVOKED',
        'SMTP authentication failed. Check username or app password.',
      );
    }
    if (responseCode === 421 || responseCode === 450 || responseCode === 451) {
      return new ProviderNormalizedError(
        'RATE_LIMITED',
        'SMTP server temporarily rate-limited the connection.',
        { retryable: true, retryAfterSeconds: 60 },
      );
    }
    if (responseCode === 550 || responseCode === 554) {
      return new ProviderNormalizedError(
        'QUOTA_EXCEEDED',
        'SMTP server rejected message due to quota or policy.',
      );
    }
    if (
      code === 'ENOTFOUND' ||
      code === 'ECONNREFUSED' ||
      code === 'ESOCKET' ||
      code === 'ETIMEDOUT'
    ) {
      return new ProviderNormalizedError(
        'INVALID_CONFIG',
        `Unable to reach SMTP server (${code || 'network error'}).`,
        { retryable: true },
      );
    }

    return new ProviderNormalizedError('UNKNOWN', msg);
  }
}
