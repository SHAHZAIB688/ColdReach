import { Injectable } from '@nestjs/common';

import { PrismaService } from '../common/prisma.service.js';

export interface AccountSendingConfig {
  id: string;
  workspaceId: string;
  status: string;
  isPaused: boolean;
  dailySendLimit: number;
  hourlySendLimit: number;
  sendingWindowStart: number;
  sendingWindowEnd: number;
  sendingTimezone: string;
  credentialsCiphertext: Uint8Array | Buffer | null;
  credentialsNonce: Uint8Array | Buffer | null;
}

export type EligibilityResult =
  | { allowed: true }
  | {
      allowed: false;
      reason: string;
      code: string;
      permanent: boolean;
      delayMs?: number;
    };

export type SafetyCheckResult =
  | { safe: true }
  | { safe: false; reason: string; code: string };

@Injectable()
export class SendingPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  getHourInTimezone(date: Date, timezone: string): number {
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        hour12: false,
        timeZone: timezone,
      });
      const hour = Number.parseInt(formatter.format(date), 10);
      return hour === 24 ? 0 : hour;
    } catch {
      return date.getUTCHours();
    }
  }

  isWithinSendingWindow(
    date: Date,
    windowStart: number,
    windowEnd: number,
    timezone: string,
  ): boolean {
    if (windowStart === windowEnd) {
      return true; // 24h window when start == end
    }
    const hour = this.getHourInTimezone(date, timezone);
    if (windowStart < windowEnd) {
      return hour >= windowStart && hour < windowEnd;
    }
    // Overnight window e.g. 22..6
    return hour >= windowStart || hour < windowEnd;
  }

  computeNextWindowDelayMs(
    date: Date,
    windowStart: number,
    windowEnd: number,
    timezone: string,
  ): number {
    if (this.isWithinSendingWindow(date, windowStart, windowEnd, timezone)) {
      return 0;
    }
    const currentHour = this.getHourInTimezone(date, timezone);
    let hoursUntilOpen = windowStart - currentHour;
    if (hoursUntilOpen <= 0) {
      hoursUntilOpen += 24;
    }
    const jitterMs = Math.floor(Math.random() * 60_000);
    return hoursUntilOpen * 60 * 60 * 1000 + jitterMs;
  }

  computeBackoffWithJitterMs(
    attemptCount: number,
    retryAfterSeconds?: number,
    randomFn: () => number = Math.random,
  ): number {
    if (retryAfterSeconds && retryAfterSeconds > 0) {
      const jitterMs = Math.floor(randomFn() * 3000);
      return retryAfterSeconds * 1000 + jitterMs;
    }
    const baseMs = 5_000;
    const expMs = Math.min(baseMs * Math.pow(2, Math.max(0, attemptCount - 1)), 300_000);
    const jitterMs = Math.floor(expMs * 0.25 * randomFn());
    return expMs + jitterMs;
  }

  async validateSafetyBeforeSend(
    workspaceId: string,
    rawEmail: string,
  ): Promise<SafetyCheckResult> {
    const email = rawEmail.trim().toLowerCase();

    const suppressed = await this.prisma.client.suppression.findUnique({
      where: {
        workspaceId_email: { workspaceId, email },
      },
      select: { reason: true },
    });
    if (suppressed) {
      return {
        safe: false,
        code: 'RECIPIENT_SUPPRESSED',
        reason: `Recipient is on suppression list (${suppressed.reason}).`,
      };
    }

    const lead = await this.prisma.client.lead.findUnique({
      where: {
        workspaceId_email: { workspaceId, email },
      },
      select: { status: true, verificationStatus: true },
    });
    if (lead) {
      if (lead.status === 'UNSUBSCRIBED' || lead.status === 'BOUNCED') {
        return {
          safe: false,
          code: `LEAD_${lead.status}`,
          reason: `Lead status is ${lead.status}.`,
        };
      }
      if (lead.verificationStatus === 'INVALID') {
        return {
          safe: false,
          code: 'LEAD_EMAIL_INVALID',
          reason: 'Lead email verification status is INVALID.',
        };
      }
    }

    return { safe: true };
  }

  async checkAccountSendingEligibility(
    account: AccountSendingConfig,
    now: Date = new Date(),
  ): Promise<EligibilityResult> {
    if (account.status !== 'ACTIVE') {
      return {
        allowed: false,
        code: 'ACCOUNT_UNHEALTHY',
        reason: `Email account status is ${account.status}.`,
        permanent: account.status === 'DISCONNECTED',
      };
    }

    if (!account.credentialsCiphertext || !account.credentialsNonce) {
      return {
        allowed: false,
        code: 'MISSING_CREDENTIALS',
        reason: 'Email account has no stored credentials.',
        permanent: true,
      };
    }

    if (account.isPaused) {
      return {
        allowed: false,
        code: 'ACCOUNT_PAUSED',
        reason: 'Email account sending is currently paused.',
        permanent: false,
        delayMs: 5 * 60 * 1000,
      };
    }

    if (
      !this.isWithinSendingWindow(
        now,
        account.sendingWindowStart,
        account.sendingWindowEnd,
        account.sendingTimezone,
      )
    ) {
      const delayMs = this.computeNextWindowDelayMs(
        now,
        account.sendingWindowStart,
        account.sendingWindowEnd,
        account.sendingTimezone,
      );
      return {
        allowed: false,
        code: 'OUTSIDE_SENDING_WINDOW',
        reason: `Outside configured sending window (${account.sendingWindowStart}:00-${account.sendingWindowEnd}:00 ${account.sendingTimezone}).`,
        permanent: false,
        delayMs,
      };
    }

    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [hourlyCount, dailyCount] = await Promise.all([
      this.prisma.client.emailJob.count({
        where: {
          workspaceId: account.workspaceId,
          emailAccountId: account.id,
          status: 'SENT',
          processedAt: { gte: oneHourAgo },
        },
      }),
      this.prisma.client.emailJob.count({
        where: {
          workspaceId: account.workspaceId,
          emailAccountId: account.id,
          status: 'SENT',
          processedAt: { gte: oneDayAgo },
        },
      }),
    ]);

    if (hourlyCount >= account.hourlySendLimit) {
      return {
        allowed: false,
        code: 'HOURLY_LIMIT_REACHED',
        reason: `Account reached hourly send limit (${account.hourlySendLimit}).`,
        permanent: false,
        delayMs: 15 * 60 * 1000,
      };
    }

    if (dailyCount >= account.dailySendLimit) {
      return {
        allowed: false,
        code: 'DAILY_LIMIT_REACHED',
        reason: `Account reached daily send limit (${account.dailySendLimit}).`,
        permanent: false,
        delayMs: 60 * 60 * 1000,
      };
    }

    return { allowed: true };
  }
}
