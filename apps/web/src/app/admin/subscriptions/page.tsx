'use client';

import { RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  AdminSubscriptionListFilters,
  PlanId,
  SubscriptionStatus,
} from '@coldreach/shared';

import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Card,
  EmptyState,
  SearchInput,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '@/components/ui';
import { AdminErrorBanner, useDebouncedValue } from '@/features/admin/admin-ui';
import { useAdminSubscriptions } from '@/features/admin/use-admin';
import {
  formatDate,
  planLabel,
  planTone,
  subscriptionTone,
} from '@/features/admin/admin-utils';

const PLAN_OPTIONS: PlanId[] = ['free', 'starter', 'pro', 'business'];
const STATUS_OPTIONS: SubscriptionStatus[] = [
  'TRIALING',
  'ACTIVE',
  'PAST_DUE',
  'CANCELED',
  'INCOMPLETE',
  'PAUSED',
];

export default function AdminSubscriptionsPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState<'' | SubscriptionStatus>('');
  const [planId, setPlanId] = useState<'' | PlanId>('');

  const filters = useMemo<AdminSubscriptionListFilters>(
    () => ({
      search: debouncedSearch || undefined,
      status: status || undefined,
      planId: planId || undefined,
    }),
    [debouncedSearch, status, planId],
  );

  const { data: subscriptions = [], isLoading, isError, error } =
    useAdminSubscriptions(filters);

  const activeCount = subscriptions.filter((item) => item.status === 'ACTIVE').length;
  const cancellingCount = subscriptions.filter((item) => item.cancelAtPeriodEnd).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Monetization"
        icon={<RefreshCw className="h-5 w-5" />}
        title="Subscriptions"
        description="Every workspace subscription with its plan, status, and billing period."
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by workspace"
            aria-label="Search subscriptions"
            className="w-full sm:max-w-xs"
          />
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value as '' | SubscriptionStatus)}
            aria-label="Filter by status"
            className="sm:w-40"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
          <Select
            value={planId}
            onChange={(event) => setPlanId(event.target.value as '' | PlanId)}
            aria-label="Filter by plan"
            className="sm:w-40"
          >
            <option value="">All plans</option>
            {PLAN_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {planLabel(option)}
              </option>
            ))}
          </Select>
          <span className="text-xs text-muted-foreground sm:ml-auto">
            {isLoading
              ? 'Loading…'
              : `${subscriptions.length} subscription${subscriptions.length === 1 ? '' : 's'}`}
          </span>
        </div>
      </Card>

      {isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load subscriptions." />
      ) : isLoading ? (
        <TableSkeleton rows={6} />
      ) : subscriptions.length === 0 ? (
        <EmptyState
          icon={<RefreshCw className="h-5 w-5" />}
          title="No subscriptions found"
          description="Subscriptions created through the billing flow will appear here."
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <SummaryTile label="Listed subscriptions" value={String(subscriptions.length)} />
            <SummaryTile label="Active" value={String(activeCount)} />
            <SummaryTile label="Cancelling at period end" value={String(cancellingCount)} />
          </div>

          <Table className="min-w-[1020px]">
            <TableHeader>
              <TableRow>
                <TableHead>Workspace</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Current period</TableHead>
                <TableHead>Cancel at period end</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subscriptions.map((subscription) => (
                <TableRow key={subscription.id}>
                  <TableCell className="font-medium">{subscription.workspaceName}</TableCell>
                  <TableCell>
                    <Badge variant={planTone(subscription.planId)}>
                      {planLabel(subscription.planId)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={subscriptionTone(subscription.status)}>
                      {subscription.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {subscription.provider}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(subscription.currentPeriodStart)} –{' '}
                    {formatDate(subscription.currentPeriodEnd)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={subscription.cancelAtPeriodEnd ? 'warning' : 'default'}>
                      {subscription.cancelAtPeriodEnd ? 'Yes' : 'No'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(subscription.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </div>
  );
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface px-4 py-3 shadow-card">
      <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{value}</p>
    </div>
  );
}
