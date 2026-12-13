import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type {
  EmailAccountItem,
  EmailAccountStatus,
  EmailProvider,
  StartOAuthResponse,
  TestEmailAccountResponse,
} from '@coldreach/shared';

import {
  decryptJsonCredential,
  encryptJsonCredential,
  resolveEncryptionKey,
} from '../../common/crypto/credential-cipher.js';
import {
  generateOpaqueToken,
  hashOpaqueToken,
  normalizeEmail,
} from '../../common/crypto/token.util.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { env } from '../../config/env.js';
import { EntitlementService } from '../billing/entitlement.service.js';
import type { WorkspaceMembershipContext } from '../workspaces/workspace.decorators.js';
import type { CompleteOAuthDto, ConnectSmtpDto } from './email-account.schemas.js';
import { GmailProviderAdapter } from './providers/gmail.provider.js';
import { MicrosoftProviderAdapter } from './providers/microsoft.provider.js';
import {
  ProviderNormalizedError,
  type EmailProviderAdapter,
  type ProviderCredentialsPayload,
  type SmtpCredentialsPayload,
} from './providers/provider.types.js';
import { SmtpProviderAdapter } from './providers/smtp.provider.js';

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

const accountSelect = {
  id: true,
  workspaceId: true,
  provider: true,
  emailAddress: true,
  displayName: true,
  status: true,
  scopes: true,
  credentialExpiresAt: true,
  lastCheckedAt: true,
  lastErrorCode: true,
  lastErrorMessage: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class EmailAccountService {
  private readonly encryptionKey: Buffer;
  private readonly adapters: Record<EmailProvider, EmailProviderAdapter>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly gmailAdapter: GmailProviderAdapter,
    private readonly microsoftAdapter: MicrosoftProviderAdapter,
    private readonly smtpAdapter: SmtpProviderAdapter,
    @Optional() private readonly entitlement?: EntitlementService,
  ) {
    this.encryptionKey = resolveEncryptionKey(
      env.CREDENTIALS_ENCRYPTION_KEY,
      env.NODE_ENV,
    );
    this.adapters = {
      GMAIL: this.gmailAdapter,
      MICROSOFT: this.microsoftAdapter,
      SMTP: this.smtpAdapter,
    };
  }

  private mapAccount(row: {
    id: string;
    workspaceId: string;
    provider: string;
    emailAddress: string;
    displayName: string | null;
    status: string;
    scopes: string[];
    credentialExpiresAt: Date | null;
    lastCheckedAt: Date | null;
    lastErrorCode: string | null;
    lastErrorMessage: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): EmailAccountItem {
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      provider: row.provider as EmailProvider,
      emailAddress: row.emailAddress,
      displayName: row.displayName,
      status: row.status as EmailAccountStatus,
      scopes: row.scopes,
      credentialExpiresAt: row.credentialExpiresAt
        ? row.credentialExpiresAt.toISOString()
        : null,
      lastCheckedAt: row.lastCheckedAt ? row.lastCheckedAt.toISOString() : null,
      lastErrorCode: row.lastErrorCode,
      lastErrorMessage: row.lastErrorMessage,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async listAccounts(workspaceId: string): Promise<EmailAccountItem[]> {
    const accounts = await this.prisma.client.emailAccount.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      select: accountSelect,
    });
    return accounts.map((a) => this.mapAccount(a));
  }

  async startOAuth(
    actor: WorkspaceMembershipContext,
    provider: 'GMAIL' | 'MICROSOFT',
  ): Promise<StartOAuthResponse> {
    const adapter = this.adapters[provider];
    if (!adapter.getAuthorizationUrl) {
      throw new BadRequestException(`${provider} does not support OAuth.`);
    }

    const rawState = generateOpaqueToken();
    const stateHash = hashOpaqueToken(rawState);
    const expiresAt = new Date(Date.now() + OAUTH_STATE_TTL_MS);

    let authorizationUrl: string;
    try {
      authorizationUrl = adapter.getAuthorizationUrl(rawState);
    } catch (err) {
      if (err instanceof ProviderNormalizedError) {
        throw new BadRequestException(err.message);
      }
      throw err;
    }

    await this.prisma.client.oAuthState.create({
      data: {
        workspaceId: actor.workspaceId,
        userId: actor.userId,
        provider,
        stateHash,
        expiresAt,
      },
    });

    return { authorizationUrl, provider };
  }

  async completeOAuth(
    actor: WorkspaceMembershipContext,
    provider: 'GMAIL' | 'MICROSOFT',
    dto: CompleteOAuthDto,
  ): Promise<EmailAccountItem> {
    const stateHash = hashOpaqueToken(dto.state);
    const oauthState = await this.prisma.client.oAuthState.findUnique({
      where: { stateHash },
      select: {
        id: true,
        workspaceId: true,
        userId: true,
        provider: true,
        expiresAt: true,
        usedAt: true,
      },
    });

    if (
      !oauthState ||
      oauthState.usedAt ||
      oauthState.expiresAt.getTime() <= Date.now() ||
      oauthState.workspaceId !== actor.workspaceId ||
      oauthState.userId !== actor.userId ||
      oauthState.provider !== provider
    ) {
      throw new BadRequestException('Invalid or expired OAuth state.');
    }

    await this.prisma.client.oAuthState.update({
      where: { id: oauthState.id },
      data: { usedAt: new Date() },
    });

    const adapter = this.adapters[provider];
    if (!adapter.exchangeCode) {
      throw new BadRequestException(`${provider} does not support OAuth code exchange.`);
    }

    let exchangeResult;
    try {
      exchangeResult = await adapter.exchangeCode(dto.code);
    } catch (err) {
      if (err instanceof ProviderNormalizedError) {
        throw new BadRequestException(err.message);
      }
      throw err;
    }

    const encrypted = encryptJsonCredential(
      exchangeResult.credentials,
      this.encryptionKey,
    );
    const emailAddress = normalizeEmail(exchangeResult.accountInfo.emailAddress);
    if (this.entitlement) {
      await this.entitlement.assertWithinLimit(
        actor.workspaceId,
        'emailAccounts',
        1,
      );
    }
    const expiresAt = exchangeResult.credentials.expiresAt
      ? new Date(exchangeResult.credentials.expiresAt)
      : null;

    const account = await this.prisma.client.$transaction(async (tx) => {
      const saved = await tx.emailAccount.upsert({
        where: {
          workspaceId_emailAddress: {
            workspaceId: actor.workspaceId,
            emailAddress,
          },
        },
        update: {
          provider,
          displayName: exchangeResult.accountInfo.displayName ?? null,
          status: 'ACTIVE',
          credentialsCiphertext: Uint8Array.from(encrypted.ciphertext),
          credentialsNonce: Uint8Array.from(encrypted.nonce),
          credentialsKeyVersion: encrypted.keyVersion,
          credentialExpiresAt: expiresAt,
          scopes: exchangeResult.scopes,
          lastCheckedAt: new Date(),
          lastErrorCode: null,
          lastErrorMessage: null,
        },
        create: {
          workspaceId: actor.workspaceId,
          provider,
          emailAddress,
          displayName: exchangeResult.accountInfo.displayName ?? null,
          status: 'ACTIVE',
          credentialsCiphertext: Uint8Array.from(encrypted.ciphertext),
          credentialsNonce: Uint8Array.from(encrypted.nonce),
          credentialsKeyVersion: encrypted.keyVersion,
          credentialExpiresAt: expiresAt,
          scopes: exchangeResult.scopes,
          lastCheckedAt: new Date(),
        },
        select: accountSelect,
      });

      await tx.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'email_account.connected',
          entityType: 'EmailAccount',
          entityId: saved.id,
          metadata: { provider, emailAddress },
        },
      });

      return saved;
    });

    return this.mapAccount(account);
  }

  async connectSmtp(
    actor: WorkspaceMembershipContext,
    dto: ConnectSmtpDto,
  ): Promise<EmailAccountItem> {
    const smtpPayload: SmtpCredentialsPayload = {
      kind: 'smtp',
      host: dto.host,
      port: dto.port,
      username: dto.username,
      password: dto.password,
      tlsMode: dto.tlsMode,
    };

    // Validate SMTP connectivity before persisting credentials.
    const check = await this.smtpAdapter.checkConnection(smtpPayload);
    if (!check.connected) {
      throw new BadRequestException(
        check.errorMessage ?? 'SMTP connectivity verification failed.',
      );
    }

    const encrypted = encryptJsonCredential(smtpPayload, this.encryptionKey);
    const emailAddress = normalizeEmail(dto.emailAddress);
    if (this.entitlement) {
      await this.entitlement.assertWithinLimit(
        actor.workspaceId,
        'emailAccounts',
        1,
      );
    }

    const account = await this.prisma.client.$transaction(async (tx) => {
      const saved = await tx.emailAccount.upsert({
        where: {
          workspaceId_emailAddress: {
            workspaceId: actor.workspaceId,
            emailAddress,
          },
        },
        update: {
          provider: 'SMTP',
          displayName: dto.displayName ?? null,
          status: 'ACTIVE',
          credentialsCiphertext: Uint8Array.from(encrypted.ciphertext),
          credentialsNonce: Uint8Array.from(encrypted.nonce),
          credentialsKeyVersion: encrypted.keyVersion,
          credentialExpiresAt: null,
          scopes: [],
          lastCheckedAt: new Date(),
          lastErrorCode: null,
          lastErrorMessage: null,
        },
        create: {
          workspaceId: actor.workspaceId,
          provider: 'SMTP',
          emailAddress,
          displayName: dto.displayName ?? null,
          status: 'ACTIVE',
          credentialsCiphertext: Uint8Array.from(encrypted.ciphertext),
          credentialsNonce: Uint8Array.from(encrypted.nonce),
          credentialsKeyVersion: encrypted.keyVersion,
          scopes: [],
          lastCheckedAt: new Date(),
        },
        select: accountSelect,
      });

      await tx.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'email_account.connected',
          entityType: 'EmailAccount',
          entityId: saved.id,
          metadata: { provider: 'SMTP', emailAddress, host: dto.host, port: dto.port },
        },
      });

      return saved;
    });

    return this.mapAccount(account);
  }

  async testConnection(
    actor: WorkspaceMembershipContext,
    accountId: string,
  ): Promise<TestEmailAccountResponse> {
    const account = await this.prisma.client.emailAccount.findUnique({
      where: { id_workspaceId: { id: accountId, workspaceId: actor.workspaceId } },
      select: {
        ...accountSelect,
        credentialsCiphertext: true,
        credentialsNonce: true,
      },
    });

    if (!account) {
      throw new NotFoundException('Email account not found.');
    }

    if (!account.credentialsCiphertext || !account.credentialsNonce) {
      throw new BadRequestException(
        'This email account is disconnected and has no stored credentials.',
      );
    }

    const credentials = decryptJsonCredential<ProviderCredentialsPayload>(
      account.credentialsCiphertext,
      account.credentialsNonce,
      this.encryptionKey,
    );

    const adapter = this.adapters[account.provider as EmailProvider];
    const check = await adapter.checkConnection(credentials);

    let refreshedUpdate: {
      credentialsCiphertext?: Uint8Array<ArrayBuffer>;
      credentialsNonce?: Uint8Array<ArrayBuffer>;
      credentialsKeyVersion?: string;
      credentialExpiresAt?: Date | null;
    } = {};

    if (check.refreshedCredentials) {
      const reEncrypted = encryptJsonCredential(
        check.refreshedCredentials,
        this.encryptionKey,
      );
      refreshedUpdate = {
        credentialsCiphertext: Uint8Array.from(reEncrypted.ciphertext),
        credentialsNonce: Uint8Array.from(reEncrypted.nonce),
        credentialsKeyVersion: reEncrypted.keyVersion,
        credentialExpiresAt: check.refreshedCredentials.expiresAt
          ? new Date(check.refreshedCredentials.expiresAt)
          : null,
      };
    }

    const updated = await this.prisma.client.emailAccount.update({
      where: { id_workspaceId: { id: accountId, workspaceId: actor.workspaceId } },
      data: {
        ...refreshedUpdate,
        status: check.connected ? 'ACTIVE' : 'ERROR',
        lastCheckedAt: new Date(),
        lastErrorCode: check.connected ? null : check.errorCode ?? 'UNKNOWN',
        lastErrorMessage: check.connected
          ? null
          : check.errorMessage ?? 'Connection check failed.',
      },
      select: accountSelect,
    });

    return {
      account: this.mapAccount(updated),
      connected: check.connected,
      ...(check.accountInfo?.quotaHint
        ? { quotaHint: check.accountInfo.quotaHint }
        : {}),
      ...(check.errorCode ? { errorCode: check.errorCode } : {}),
      ...(check.errorMessage ? { errorMessage: check.errorMessage } : {}),
    };
  }

  async disconnectAccount(
    actor: WorkspaceMembershipContext,
    accountId: string,
  ): Promise<EmailAccountItem> {
    const account = await this.prisma.client.emailAccount.findUnique({
      where: { id_workspaceId: { id: accountId, workspaceId: actor.workspaceId } },
      select: {
        id: true,
        provider: true,
        emailAddress: true,
        credentialsCiphertext: true,
        credentialsNonce: true,
      },
    });

    if (!account) {
      throw new NotFoundException('Email account not found.');
    }

    if (account.credentialsCiphertext && account.credentialsNonce) {
      try {
        const credentials = decryptJsonCredential<ProviderCredentialsPayload>(
          account.credentialsCiphertext,
          account.credentialsNonce,
          this.encryptionKey,
        );
        const adapter = this.adapters[account.provider as EmailProvider];
        if (adapter.revokeCredentials) {
          await adapter.revokeCredentials(credentials);
        }
      } catch {
        // Best-effort remote revocation; always clear local credentials below.
      }
    }

    const updated = await this.prisma.client.$transaction(async (tx) => {
      const saved = await tx.emailAccount.update({
        where: { id_workspaceId: { id: accountId, workspaceId: actor.workspaceId } },
        data: {
          status: 'DISCONNECTED',
          credentialsCiphertext: null,
          credentialsNonce: null,
          credentialsKeyVersion: null,
          credentialExpiresAt: null,
          lastErrorCode: null,
          lastErrorMessage: null,
        },
        select: accountSelect,
      });

      await tx.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'email_account.disconnected',
          entityType: 'EmailAccount',
          entityId: saved.id,
          metadata: { provider: account.provider, emailAddress: account.emailAddress },
        },
      });

      return saved;
    });

    return this.mapAccount(updated);
  }

  async deleteAccount(
    actor: WorkspaceMembershipContext,
    accountId: string,
  ): Promise<{ message: string }> {
    await this.disconnectAccount(actor, accountId);
    await this.prisma.client.$transaction([
      this.prisma.client.emailAccount.delete({
        where: { id_workspaceId: { id: accountId, workspaceId: actor.workspaceId } },
      }),
      this.prisma.client.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'email_account.deleted',
          entityType: 'EmailAccount',
          entityId: accountId,
        },
      }),
    ]);

    return { message: 'Email account removed.' };
  }
}
