import { resolve4, resolveMx } from 'node:dns/promises';
import { Injectable, Optional } from '@nestjs/common';

import type {
  EmailVerificationOutput,
  EmailVerificationProvider,
} from './verification-provider.interface.js';

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
  'dispostable.com',
  'getnada.com',
  'maildrop.cc',
]);

const ROLE_PREFIXES = new Set([
  'info',
  'support',
  'sales',
  'admin',
  'administrator',
  'noreply',
  'no-reply',
  'contact',
  'hello',
  'billing',
  'hr',
  'jobs',
  'team',
  'office',
  'help',
  'postmaster',
  'abuse',
]);

interface CachedDnsEntry {
  dnsValid: boolean;
  mxFound: boolean;
  transientFailure: boolean;
  reason: string | null;
  expiresAt: number;
}

export interface DnsLookupFns {
  resolveMx: (domain: string) => Promise<Array<{ exchange: string; priority: number }>>;
  resolveA: (domain: string) => Promise<string[]>;
}

const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const DEFAULT_LOOKUP_TIMEOUT_MS = 3_000;

@Injectable()
export class DnsEmailVerifierService implements EmailVerificationProvider {
  public readonly name = 'built-in-dns';
  private readonly cache = new Map<string, CachedDnsEntry>();
  private readonly dnsFns: DnsLookupFns;
  private readonly timeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly externalProvider: EmailVerificationProvider | undefined;

  constructor(
    @Optional()
    options?: {
      dnsFns?: DnsLookupFns;
      timeoutMs?: number;
      cacheTtlMs?: number;
      externalProvider?: EmailVerificationProvider;
    },
  ) {
    this.dnsFns = options?.dnsFns ?? {
      resolveMx: (domain) => resolveMx(domain),
      resolveA: (domain) => resolve4(domain),
    };
    this.timeoutMs = options?.timeoutMs ?? DEFAULT_LOOKUP_TIMEOUT_MS;
    this.cacheTtlMs = options?.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.externalProvider = options?.externalProvider;
  }

  private withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const err = new Error(`${label} timed out after ${this.timeoutMs}ms`) as Error & {
          code: string;
        };
        err.code = 'ETIMEOUT';
        reject(err);
      }, this.timeoutMs);

      promise.then(
        (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        (err) => {
          clearTimeout(timer);
          reject(err);
        },
      );
    });
  }

  private isValidSyntax(email: string): boolean {
    if (email.length < 3 || email.length > 254) return false;
    return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(
      email,
    );
  }

  private isValidDomain(domain: string): boolean {
    if (domain.length < 3 || domain.length > 253) return false;
    const labels = domain.split('.');
    if (labels.length < 2) return false;
    const tld = labels[labels.length - 1]!;
    if (!/^[a-zA-Z]{2,63}$/.test(tld)) return false;
    return labels.every(
      (label) =>
        label.length >= 1 &&
        label.length <= 63 &&
        /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/.test(label),
    );
  }

  private async lookupDomain(domain: string): Promise<CachedDnsEntry> {
    const cached = this.cache.get(domain);
    if (cached && cached.expiresAt > Date.now()) {
      return cached;
    }

    let dnsValid = false;
    let mxFound = false;
    let transientFailure = false;
    let reason: string | null = null;

    try {
      const mxRecords = await this.withTimeout(
        this.dnsFns.resolveMx(domain),
        'MX lookup',
      );
      if (mxRecords.length > 0) {
        dnsValid = true;
        mxFound = true;
      } else {
        try {
          const aRecords = await this.withTimeout(
            this.dnsFns.resolveA(domain),
            'A lookup',
          );
          dnsValid = aRecords.length > 0;
        } catch {
          dnsValid = false;
        }
        reason = dnsValid
          ? 'Domain exists but has no MX records.'
          : 'Domain has no MX records.';
      }
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      if (code === 'ETIMEOUT' || code === 'ESERVFAIL' || code === 'ECONNREFUSED') {
        transientFailure = true;
        reason = `DNS lookup failed (${code}).`;
      } else {
        // Check A record to distinguish non-existent domain vs missing MX
        try {
          const aRecords = await this.withTimeout(
            this.dnsFns.resolveA(domain),
            'A lookup',
          );
          dnsValid = aRecords.length > 0;
          reason = dnsValid
            ? 'Domain exists but has no MX records.'
            : 'Domain does not resolve.';
        } catch (aErr) {
          const aCode = (aErr as { code?: string }).code ?? '';
          if (aCode === 'ETIMEOUT' || aCode === 'ESERVFAIL') {
            transientFailure = true;
            reason = `DNS lookup failed (${aCode}).`;
          } else {
            reason = 'Domain DNS record not found.';
          }
        }
      }
    }

    const entry: CachedDnsEntry = {
      dnsValid,
      mxFound,
      transientFailure,
      reason,
      expiresAt: Date.now() + (transientFailure ? 30_000 : this.cacheTtlMs),
    };
    this.cache.set(domain, entry);
    return entry;
  }

  async verify(rawEmail: string): Promise<EmailVerificationOutput> {
    const email = rawEmail.trim().toLowerCase();
    const syntaxValid = this.isValidSyntax(email);
    if (!syntaxValid) {
      return {
        status: 'INVALID',
        provider: this.name,
        syntaxValid: false,
        domainValid: false,
        dnsValid: false,
        mxFound: false,
        isDisposable: false,
        isRoleBased: false,
        reason: 'Invalid email syntax.',
      };
    }

    const [localPart = '', domain = ''] = email.split('@');
    const domainValid = this.isValidDomain(domain);
    if (!domainValid) {
      return {
        status: 'INVALID',
        provider: this.name,
        syntaxValid: true,
        domainValid: false,
        dnsValid: false,
        mxFound: false,
        isDisposable: false,
        isRoleBased: false,
        reason: 'Invalid domain format.',
      };
    }

    const isDisposable = DISPOSABLE_DOMAINS.has(domain);
    const isRoleBased = ROLE_PREFIXES.has(localPart);

    const dns = await this.lookupDomain(domain);
    if (dns.transientFailure) {
      return {
        status: 'UNKNOWN',
        provider: this.name,
        syntaxValid: true,
        domainValid: true,
        dnsValid: false,
        mxFound: false,
        isDisposable,
        isRoleBased,
        reason: dns.reason,
      };
    }

    if (!dns.mxFound) {
      return {
        status: 'INVALID',
        provider: this.name,
        syntaxValid: true,
        domainValid: true,
        dnsValid: dns.dnsValid,
        mxFound: false,
        isDisposable,
        isRoleBased,
        reason: dns.reason ?? 'No MX records found for domain.',
      };
    }

    if (isDisposable || isRoleBased) {
      return {
        status: 'RISKY',
        provider: this.name,
        syntaxValid: true,
        domainValid: true,
        dnsValid: true,
        mxFound: true,
        isDisposable,
        isRoleBased,
        reason: isDisposable
          ? 'Disposable email domain detected.'
          : 'Role-based email address detected.',
      };
    }

    if (this.externalProvider) {
      try {
        return await this.externalProvider.verify(email);
      } catch (err) {
        return {
          status: 'UNKNOWN',
          provider: this.externalProvider.name,
          syntaxValid: true,
          domainValid: true,
          dnsValid: true,
          mxFound: true,
          isDisposable: false,
          isRoleBased: false,
          reason:
            err instanceof Error
              ? `External provider error: ${err.message}`
              : 'External verification provider failed.',
        };
      }
    }

    return {
      status: 'VALID',
      provider: this.name,
      syntaxValid: true,
      domainValid: true,
      dnsValid: true,
      mxFound: true,
      isDisposable: false,
      isRoleBased: false,
      reason: 'Syntax and domain MX records verified.',
    };
  }
}
