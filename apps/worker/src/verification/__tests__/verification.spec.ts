process.env.NODE_ENV ??= 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/coldreach_test';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { EmailVerificationJobPayload } from '@coldreach/shared';
import type { Job } from 'bullmq';

import type { PrismaService } from '../../common/prisma.service.js';
import { EmailVerificationProcessor } from '../../processors/email-verification.processor.js';
import { DnsEmailVerifierService } from '../dns-email-verifier.service.js';

describe('DnsEmailVerifierService', () => {
  it('rejects invalid syntax and invalid domains', async () => {
    const verifier = new DnsEmailVerifierService();

    const badSyntax = await verifier.verify('not-an-email');
    assert.equal(badSyntax.status, 'INVALID');
    assert.equal(badSyntax.syntaxValid, false);

    const badDomain = await verifier.verify('user@localhost');
    assert.equal(badDomain.status, 'INVALID');
    assert.equal(badDomain.domainValid, false);
  });

  it('marks domains with missing MX records as INVALID', async () => {
    const verifier = new DnsEmailVerifierService({
      dnsFns: {
        resolveMx: async () => [],
        resolveA: async () => ['93.184.216.34'],
      },
    });

    const result = await verifier.verify('alex@nomx.example');
    assert.equal(result.status, 'INVALID');
    assert.equal(result.mxFound, false);
    assert.equal(result.dnsValid, true);
  });

  it('returns UNKNOWN on DNS lookup timeout without marking INVALID', async () => {
    const verifier = new DnsEmailVerifierService({
      timeoutMs: 30,
      dnsFns: {
        resolveMx: () =>
          new Promise((resolve) => {
            setTimeout(() => resolve([{ exchange: 'mx.slow.example', priority: 10 }]), 200);
          }),
        resolveA: async () => ['1.2.3.4'],
      },
    });

    const result = await verifier.verify('alex@slow.example');
    assert.equal(result.status, 'UNKNOWN');
    assert.match(result.reason ?? '', /ETIMEOUT/);
  });

  it('detects disposable domains and role-based addresses as RISKY and caches DNS', async () => {
    let mxLookupCount = 0;
    const verifier = new DnsEmailVerifierService({
      dnsFns: {
        resolveMx: async () => {
          mxLookupCount += 1;
          return [{ exchange: 'mx.example.com', priority: 10 }];
        },
        resolveA: async () => ['1.2.3.4'],
      },
    });

    const disposable = await verifier.verify('temp@mailinator.com');
    assert.equal(disposable.status, 'RISKY');
    assert.equal(disposable.isDisposable, true);

    const roleBased = await verifier.verify('info@acme.com');
    assert.equal(roleBased.status, 'RISKY');
    assert.equal(roleBased.isRoleBased, true);

    // Second lookup for same domain acme.com should use DNS cache
    const valid = await verifier.verify('alex@acme.com');
    assert.equal(valid.status, 'VALID');
    assert.equal(mxLookupCount, 2); // 1 for mailinator.com, 1 for acme.com
  });

  it('handles external provider failure gracefully as UNKNOWN', async () => {
    const verifier = new DnsEmailVerifierService({
      dnsFns: {
        resolveMx: async () => [{ exchange: 'mx.acme.com', priority: 10 }],
        resolveA: async () => ['1.2.3.4'],
      },
      externalProvider: {
        name: 'mock-external',
        verify: async () => {
          throw new Error('429 External rate limit');
        },
      },
    });

    const result = await verifier.verify('alex@acme.com');
    assert.equal(result.status, 'UNKNOWN');
    assert.equal(result.provider, 'mock-external');
    assert.match(result.reason ?? '', /429 External rate limit/);
  });
});

describe('EmailVerificationProcessor persistence and usage', () => {
  it('updates lead status, stores verification history, and records EMAIL_VERIFIED usage', async () => {
    let updatedStatus: string | undefined;
    let historyCreated = false;
    let usageMetric: string | undefined;

    const mockPrisma = {
      client: {
        lead: {
          updateMany: async (args: { data: { verificationStatus: string } }) => {
            updatedStatus = args.data.verificationStatus;
            return { count: 1 };
          },
        },
        emailVerificationResult: {
          create: async () => {
            historyCreated = true;
            return { id: 'ver-res-1' };
          },
        },
        usageRecord: {
          create: async (args: { data: { metric: string } }) => {
            usageMetric = args.data.metric;
            return { id: 'usage-1' };
          },
        },
        $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
          fn(mockPrisma.client),
      },
    } as unknown as PrismaService;

    const verifier = new DnsEmailVerifierService({
      dnsFns: {
        resolveMx: async () => [{ exchange: 'mx.acme.com', priority: 10 }],
        resolveA: async () => ['1.2.3.4'],
      },
    });

    const processor = new EmailVerificationProcessor(mockPrisma, verifier);
    const out = await processor.process({
      data: {
        workspaceId: 'ws-1',
        leadId: 'lead-1',
        email: 'alex@acme.com',
      },
    } as Job<EmailVerificationJobPayload>);

    assert.equal(out.status, 'VALID');
    assert.equal(updatedStatus, 'VALID');
    assert.equal(historyCreated, true);
    assert.equal(usageMetric, 'EMAIL_VERIFIED');
  });
});
