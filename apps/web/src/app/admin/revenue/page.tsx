'use client';

import { TrendingUp } from 'lucide-react';

import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ChartCard,
  MetricCardSkeleton,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { AdminErrorBanner } from '@/features/admin/admin-ui';
import { useAdminRevenue } from '@/features/admin/use-admin';
import { formatCents, formatNumber, planLabel, planTone } from '@/features/admin/admin-utils';

export default function AdminRevenuePage() {
  const { data: revenue, isLoading, isError, error } = useAdminRevenue();

  const byPlan = revenue?.byPlan ?? [];
  const monthly = revenue?.monthly ?? [];
  const maxPlanRevenue = Math.max(...byPlan.map((entry) => entry.monthlyCents), 1);
  const maxMonthly = Math.max(...monthly.map((entry) => entry.amountCents), 1);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Monetization"
        icon={<TrendingUp className="h-5 w-5" />}
        title="Revenue Analytics"
        description="Recurring revenue and invoiced billing history derived from live subscription and invoice records."
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <MetricCardSkeleton key={index} />
          ))}
        </div>
      ) : isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load revenue analytics." />
      ) : revenue ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Monthly Recurring Revenue"
              value={formatCents(revenue.mrrCents, revenue.currency)}
              hint="Sum of active plan prices"
              tone="indigo"
              icon={<TrendingUp className="h-4 w-4" />}
            />
            <StatCard
              label="Annual Run Rate"
              value={formatCents(revenue.arrCents, revenue.currency)}
              hint="MRR × 12"
              tone="violet"
              icon={<TrendingUp className="h-4 w-4" />}
            />
            <StatCard
              label="Active Subscriptions"
              value={formatNumber(revenue.activeSubscriptions)}
              hint="Trialing, active, past due"
              tone="emerald"
              icon={<TrendingUp className="h-4 w-4" />}
            />
            <StatCard
              label="Paid Subscriptions"
              value={formatNumber(revenue.paidSubscriptions)}
              hint="Workspaces on a paid plan"
              tone="cyan"
              icon={<TrendingUp className="h-4 w-4" />}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard
              title="Revenue by plan"
              description="Monthly recurring contribution of each plan."
            >
              {byPlan.length === 0 ? (
                <EmptyChart message="No paid subscriptions yet." />
              ) : (
                <div className="space-y-3">
                  {byPlan.map((entry) => (
                    <div key={entry.planId} className="grid grid-cols-12 items-center gap-3 text-xs">
                      <span className="col-span-4 sm:col-span-3">
                        <Badge variant={planTone(entry.planId)}>{planLabel(entry.planId)}</Badge>
                      </span>
                      <div className="col-span-8 h-2.5 overflow-hidden rounded-full bg-muted sm:col-span-6">
                        <div
                          className="grad-primary h-full rounded-full transition-[width] duration-300"
                          style={{
                            width: `${Math.round((entry.monthlyCents / maxPlanRevenue) * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="col-span-12 text-right tabular-nums text-muted-foreground sm:col-span-3">
                        {formatCents(entry.monthlyCents, revenue.currency)} ·{' '}
                        {formatNumber(entry.subscriberCount)} subs
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </ChartCard>

            <ChartCard
              title="Invoiced revenue by month"
              description="Totals from billing provider invoices."
            >
              {monthly.length === 0 ? (
                <EmptyChart message="No invoices recorded yet." />
              ) : (
                <div className="space-y-3">
                  {monthly.map((entry) => (
                    <div key={entry.month} className="grid grid-cols-12 items-center gap-3 text-xs">
                      <span className="col-span-3 font-mono text-muted-foreground">
                        {entry.month}
                      </span>
                      <div className="col-span-5 h-2.5 overflow-hidden rounded-full bg-muted sm:col-span-6">
                        <div
                          className="grad-accent h-full rounded-full transition-[width] duration-300"
                          style={{
                            width: `${Math.round((entry.amountCents / maxMonthly) * 100)}%`,
                          }}
                        />
                      </div>
                      <span className="col-span-4 text-right tabular-nums text-muted-foreground sm:col-span-3">
                        {formatCents(entry.amountCents, revenue.currency)} ·{' '}
                        {formatNumber(entry.invoiceCount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </ChartCard>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Plan contribution</CardTitle>
              <p className="text-sm text-muted-foreground">
                Detail view of subscriber counts and recurring revenue per plan.
              </p>
            </CardHeader>
            <CardContent>
              <Table className="min-w-[620px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead>
                    <TableHead>Subscribers</TableHead>
                    <TableHead>Monthly recurring</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {byPlan.map((entry) => (
                    <TableRow key={entry.planId}>
                      <TableCell>
                        <Badge variant={planTone(entry.planId)}>{planLabel(entry.planId)}</Badge>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatNumber(entry.subscriberCount)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatCents(entry.monthlyCents, revenue.currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-surface-muted/40 px-6 py-10 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
