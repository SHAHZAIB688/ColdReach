import type {
  CampaignStatus,
  EmailAccountStatus,
  PlanId,
  SubscriptionStatus,
  WorkspaceRole,
} from '@coldreach/shared';
import { PLAN_CATALOG } from '@coldreach/shared';

export type StatusTone = 'default' | 'success' | 'warning' | 'danger' | 'info';

const DASH = '—';

export function formatNumber(value: number): string {
  return value.toLocaleString();
}

export function formatCents(cents: number, currency = 'USD'): string {
  return (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  });
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return DASH;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return DASH;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return DASH;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return DASH;
  return date.toLocaleString();
}

export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function planLabel(planId: PlanId): string {
  return PLAN_CATALOG[planId]?.name ?? planId;
}

export function planTone(planId: PlanId): StatusTone {
  switch (planId) {
    case 'business':
      return 'info';
    case 'pro':
      return 'success';
    case 'starter':
      return 'warning';
    default:
      return 'default';
  }
}

export function subscriptionTone(status: SubscriptionStatus): StatusTone {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'TRIALING':
      return 'info';
    case 'PAST_DUE':
      return 'warning';
    case 'CANCELED':
    case 'INCOMPLETE':
      return 'danger';
    default:
      return 'default';
  }
}

export function campaignTone(status: CampaignStatus): StatusTone {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'SCHEDULED':
      return 'info';
    case 'PAUSED':
      return 'warning';
    case 'DRAFT':
      return 'default';
    default:
      return 'default';
  }
}

export function emailAccountTone(status: EmailAccountStatus): StatusTone {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'PENDING':
      return 'info';
    case 'DISCONNECTED':
      return 'warning';
    case 'ERROR':
      return 'danger';
    default:
      return 'default';
  }
}

export function workspaceRoleLabel(role: WorkspaceRole): string {
  return titleCase(role);
}

export function initialsFor(name: string | null, email: string): string {
  const source = (name ?? email).trim();
  return source.slice(0, 2).toUpperCase();
}
