process.env.NODE_ENV ??= 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/coldreach_test';

import assert from 'node:assert/strict';
import { BadRequestException } from '@nestjs/common';
import { describe, it } from 'node:test';

import {
  decryptJsonCredential,
  encryptJsonCredential,
  resolveEncryptionKey,
} from '../../../common/crypto/credential-cipher.js';
import type { PrismaService } from '../../../common/prisma/prisma.service.js';
import type { WorkspaceMembershipContext } from '../../workspaces/workspace.decorators.js';
import { EmailAccountService } from '../email-account.service.js';
import { GmailProviderAdapter } from '../providers/gmail.provider.js';
import { MicrosoftProviderAdapter } from '../providers/microsoft.provider.js';
import { SmtpProviderAdapter } from '../providers/smtp.provider.js';

function createActor(): WorkspaceMembershipContext {
  return {
    id: 'mem-1',
    workspaceId: 'ws-1',
    userId: 'user-1',
    role: 'OWNER',
    workspace: {
      id: 'ws-1',
      name: 'Test Workspace',
      slug: 'test-workspace',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };
}

describe('Credential cipher (AES-256-GCM)', () => {
  it('encrypts and decrypts JSON credentials and rejects tampered ciphertext', () => {
    const key = resolveEncryptionKey(undefined, 'test');
    const encrypted = encryptJsonCredential(
      { kind: 'oauth', accessToken: 'secret-access-token' },
      key,
    );

    const decrypted = decryptJsonCredential<{ accessToken: string }>(
      encrypted.ciphertext,
      encrypted.nonce,
      key,
    );
    assert.equal(decrypted.accessToken, 'secret-access-token');

    // Tamper with one byte
    const tampered = Buffer.from(encrypted.ciphertext);
    tampered[0] = (tampered[0] ?? 0) ^ 0xff;
    assert.throws(() =>
      decryptJsonCredential(tampered, encrypted.nonce, key),
    );
  });
});

describe('EmailAccountService with mocked OAuth and SMTP providers', () => {
  it('completes Gmail OAuth, refreshes expiring token, handles revoked token, and disconnects', async () => {
    const key = resolveEncryptionKey(undefined, 'test');
    let storedState: {
      id: string;
      workspaceId: string;
      userId: string;
      provider: string;
      stateHash: string;
      expiresAt: Date;
      usedAt: Date | null;
    } | null = null;

    let storedAccount: Record<string, unknown> | null = null;
    let revokeCalled = false;
    let refreshMode: 'ok' | 'revoked' = 'ok';

    const mockFetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        if (refreshMode === 'revoked') {
          return new Response(JSON.stringify({ error: 'invalid_grant' }), {
            status: 400,
          });
        }
        return new Response(
          JSON.stringify({
            access_token: 'mock-access-token-2',
            refresh_token: 'mock-refresh-token',
            expires_in: 3600,
            scope: 'https://www.googleapis.com/auth/gmail.send',
            token_type: 'Bearer',
          }),
          { status: 200 },
        );
      }
      if (url.includes('googleapis.com/oauth2/v2/userinfo')) {
        return new Response(
          JSON.stringify({ email: 'sender@gmail.com', name: 'Sender' }),
          { status: 200 },
        );
      }
      if (url.includes('oauth2.googleapis.com/revoke')) {
        revokeCalled = true;
        return new Response('', { status: 200 });
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    const gmail = new GmailProviderAdapter(
      {
        clientId: 'google-client-id',
        clientSecret: 'google-client-secret',
        redirectUri: 'http://localhost:3000/email-accounts/callback/gmail',
      },
      mockFetch,
    );
    const microsoft = new MicrosoftProviderAdapter(
      {
        clientId: 'ms-client-id',
        clientSecret: 'ms-client-secret',
        redirectUri: 'http://localhost:3000/email-accounts/callback/microsoft',
        tenantId: 'common',
      },
      mockFetch,
    );
    const smtp = new SmtpProviderAdapter(() => ({
      verify: async () => true,
      sendMail: async () => ({ messageId: 'smtp-1' }) as never,
      close: () => undefined,
    }));

    const mockPrisma = {
      client: {
        oAuthState: {
          create: async (args: { data: typeof storedState }) => {
            storedState = { ...args.data!, id: 'state-1', usedAt: null };
            return storedState;
          },
          findUnique: async (args: { where: { stateHash: string } }) => {
            if (storedState && storedState.stateHash === args.where.stateHash) {
              return storedState;
            }
            return null;
          },
          update: async (args: { data: { usedAt: Date } }) => {
            if (storedState) storedState.usedAt = args.data.usedAt;
            return storedState;
          },
        },
        emailAccount: {
          upsert: async (args: { create: Record<string, unknown> }) => {
            storedAccount = {
              id: 'acc-1',
              ...args.create,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
            return storedAccount;
          },
          findUnique: async () => storedAccount,
          update: async (args: { data: Record<string, unknown> }) => {
            storedAccount = { ...storedAccount, ...args.data, updatedAt: new Date() };
            return storedAccount;
          },
        },
        auditLog: {
          create: async () => ({ id: 'audit-1' }),
        },
        $transaction: async (fnOrOps: unknown) => {
          if (typeof fnOrOps === 'function') {
            return (fnOrOps as (tx: unknown) => Promise<unknown>)(mockPrisma.client);
          }
          return Promise.all(fnOrOps as Promise<unknown>[]);
        },
      },
    } as unknown as PrismaService;

    const service = new EmailAccountService(mockPrisma, gmail, microsoft, smtp);
    const actor = createActor();

    // 1. Start OAuth
    const start = await service.startOAuth(actor, 'GMAIL');
    const authUrl = new URL(start.authorizationUrl);
    const rawState = authUrl.searchParams.get('state')!;
    assert.ok(rawState.length >= 10);

    // 2. Complete OAuth callback
    const connected = await service.completeOAuth(actor, 'GMAIL', {
      code: 'auth-code-123',
      state: rawState,
    });
    assert.equal(connected.emailAddress, 'sender@gmail.com');
    assert.equal(connected.status, 'ACTIVE');

    // Replay of used state must fail
    await assert.rejects(
      () =>
        service.completeOAuth(actor, 'GMAIL', {
          code: 'auth-code-123',
          state: rawState,
        }),
      BadRequestException,
    );

    // 3. Force expiring token & verify refresh on testConnection
    const expiredCreds = encryptJsonCredential(
      {
        kind: 'oauth',
        accessToken: 'expired-token',
        refreshToken: 'mock-refresh-token',
        expiresAt: new Date(Date.now() - 10_000).toISOString(),
      },
      key,
    );
    storedAccount!.credentialsCiphertext = expiredCreds.ciphertext;
    storedAccount!.credentialsNonce = expiredCreds.nonce;

    const testOk = await service.testConnection(actor, 'acc-1');
    assert.equal(testOk.connected, true);
    assert.equal(testOk.account.status, 'ACTIVE');

    // 4. Revoked refresh token -> AUTH_REVOKED + ERROR status
    storedAccount!.credentialsCiphertext = expiredCreds.ciphertext;
    storedAccount!.credentialsNonce = expiredCreds.nonce;
    refreshMode = 'revoked';

    const testRevoked = await service.testConnection(actor, 'acc-1');
    assert.equal(testRevoked.connected, false);
    assert.equal(testRevoked.errorCode, 'AUTH_REVOKED');
    assert.equal(testRevoked.account.status, 'ERROR');

    // 5. Disconnect revokes & clears encrypted credentials
    const disconnected = await service.disconnectAccount(actor, 'acc-1');
    assert.equal(revokeCalled, true);
    assert.equal(disconnected.status, 'DISCONNECTED');
    assert.equal(storedAccount!.credentialsCiphertext, null);
    assert.equal(storedAccount!.credentialsNonce, null);
  });

  it('rejects SMTP connection before saving when verify fails and normalizes SMTP errors', async () => {
    const smtpFail = new SmtpProviderAdapter(() => ({
      verify: async () => {
        const err = new Error('Invalid login') as Error & {
          code: string;
          responseCode: number;
        };
        err.code = 'EAUTH';
        err.responseCode = 535;
        throw err;
      },
      sendMail: async () => ({ messageId: 'x' }) as never,
      close: () => undefined,
    }));

    let upsertCalled = false;
    const mockPrisma = {
      client: {
        emailAccount: {
          upsert: async () => {
            upsertCalled = true;
            return {};
          },
        },
      },
    } as unknown as PrismaService;

    const service = new EmailAccountService(
      mockPrisma,
      new GmailProviderAdapter(),
      new MicrosoftProviderAdapter(),
      smtpFail,
    );

    await assert.rejects(
      () =>
        service.connectSmtp(createActor(), {
          emailAddress: 'smtp@company.com',
          host: 'smtp.company.com',
          port: 587,
          username: 'smtp@company.com',
          password: 'wrong-password',
          tlsMode: 'STARTTLS',
        }),
      BadRequestException,
    );
    assert.equal(upsertCalled, false);

    // Verify error normalization codes
    assert.equal(
      smtpFail.normalizeError({ responseCode: 421, message: 'Too many' }).code,
      'RATE_LIMITED',
    );
    assert.equal(
      smtpFail.normalizeError({ responseCode: 550, message: 'Quota' }).code,
      'QUOTA_EXCEEDED',
    );
    assert.equal(
      smtpFail.normalizeError({ code: 'ECONNREFUSED', message: 'Refused' }).code,
      'INVALID_CONFIG',
    );
  });

  it('normalizes Microsoft Graph 429 rate limits', async () => {
    const ms = new MicrosoftProviderAdapter(
      {
        clientId: 'id',
        clientSecret: 'secret',
        redirectUri: 'http://localhost:3000/cb',
        tenantId: 'common',
      },
      (async () =>
        new Response(JSON.stringify({ error: { message: 'Throttled' } }), {
          status: 429,
          headers: { 'retry-after': '45' },
        })) as typeof fetch,
    );

    await assert.rejects(
      () =>
        ms.sendMessage(
          { kind: 'oauth', accessToken: 'tok' },
          {
            fromEmail: 'a@b.com',
            toEmail: 'c@d.com',
            subject: 'Hi',
            textBody: 'Hello',
          },
        ),
      (err: unknown) => {
        const normalized = ms.normalizeError(err);
        return (
          normalized.code === 'RATE_LIMITED' &&
          normalized.retryable === true &&
          normalized.retryAfterSeconds === 45
        );
      },
    );
  });
});
