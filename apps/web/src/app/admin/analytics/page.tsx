'use client';

import { BarChart3, Megaphone, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import type { AnalyticsDateRange } from '@coldreach/shared';

import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ChartCard,
  MetricCardSkeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { AdminErrorBanner } from '@/features/admin/admin-ui';
import { useAdminAnalytics } from '@/features/admin/use-admin';
import {
  campaignTone,
  formatCents,
  formatDate,
  formatNumber,
  planLabel,
  planTone,
} from '@/features/admin/admin-utils';

const CHART_WINDOW = 14;

export default function AdminAnalyticsPage() {
  const [range, setRange] = useState<AnalyticsDateRange>('30D');
  const { data, isLoading, isError, error } = useAdminAnalytics(range);

  const registrations = (data?.userRegistrations ?? []).slice(-CHART_WINDOW);
  const workspaceGrowth = (data?.workspaceGrowth ?? []).slice(-CHART_WINDOW);
  const emailActivity = (data?.emailActivity ?? []).slice(-CHART_WINDOW);
  const revenueTrend = data?.revenueTrend ?? [];
  const distribution = data?.subscriptionDistribution ?? [];

  const maxRegistrations = Math.max(...registrations.map((p) => p.count), 1);
  const maxWorkspaceGrowth = Math.max(...workspaceGrowth.map((p) => p.count), 1);
  const maxEmail = Math.max(
    ...emailActivity.map((p) => Math.max(p.sent, p.failed)),
    1,
  );
  const maxRevenue = Math.max(...revenueTrend.map((p) => p.amountCents), 1);
  const maxDistribution = Math.max(...distribution.map((p) => p.count), 1);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Super Admin"
        icon={<BarChart3 className="h-5 w-5" />}
        title="Platform Analytics"
        description="Registration, growth, campaign, sending, subscription, and revenue trends across the entire platform."
        actions={
          <Tabs
            value={range}
            onValueChange={(value) => setRange(value as AnalyticsDateRange)}
            defaultValue="30D"
          >
            <TabsList>
              <TabsTrigger value="7D">7D</TabsTrigger>
              <TabsTrigger value="30D">30D</TabsTrigger>
              <TabsTrigger value="90D">90D</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <MetricCardSkeleton key={index} />
          ))}
        </div>
      ) : isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load platform analytics." />
      ) : data ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard
              title="User registration trends"
              description={`New accounts per day for the selected range (${range}).`}
            >
              {registrations.length === 0 ? (
                <EmptyChart message="No registrations in this range." />
              ) : (
                <BarRows
                  rows={registrations.map((point) => ({
                    key: point.date,
                    label: point.date,
                    value: point.count,
                    percent: Math.round((point.count / maxRegistrations) * 100),
                    barClass: 'grad-primary',
                    valueLabel: formatNumber(point.count),
                  }))}
                />
              )}
            </ChartCard>

            <ChartCard
              title="Workspace growth"
              description={`Workspaces created per day for the selected range (${range}).`}
            >
              {workspaceGrowth.length === 0 ? (
                <EmptyChart message="No workspaces created in this range." />
              ) : (
                <BarRows
                  rows={workspaceGrowth.map((point) => ({
                    key: point.date,
                    label: point.date,
                    value: point.count,
                    percent: Math.round((point.count / maxWorkspaceGrowth) * 100),
                    barClass: 'grad-accent',
                    valueLabel: formatNumber(point.count),
                  }))}
                />
              )}
            </ChartCard>
          </div>

          <ChartCard
            title="Email sending activity"
            description="Provider-submitted sends and failures per day."
            action={
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="grad-accent h-2.5 w-2.5 rounded-full" />
                  Sent
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-danger" />
                  Failed
                </span>
              </div>
            }
          >
            {emailActivity.length === 0 ? (
              <EmptyChart message="No sending activity in this range." />
            ) : (
              <BarRows
                rows={emailActivity.map((point) => ({
                  key: point.date,
                  label: point.date,
                  value: point.sent,
                  percent: Math.round((point.sent / maxEmail) * 100),
                  barClass: 'grad-accent',
                  valueLabel: `${formatNumber(point.sent)} sent · ${formatNumber(point.failed)} failed`,
                  secondary:
                    point.failed > 0
                      ? { percent: Math.round((point.failed / maxEmail) * 100) }
                      : undefined,
                }))}
              />
            )}
          </ChartCard>

          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard
              title="Subscription distribution"
              description="Workspaces currently assigned to each plan."
            >
              {distribution.length === 0 ? (
                <EmptyChart message="No subscriptions recorded." />
              ) : (
                <BarRows
                  rows={distribution.map((entry) => ({
                    key: entry.planId,
                    label: planLabel(entry.planId),
                    value: entry.count,
                    percent: Math.round((entry.count / maxDistribution) * 100),
                    barClass: 'grad-primary',
                    valueLabel: `${formatNumber(entry.count)} workspaces`,
                  }))}
                />
              )}
            </ChartCard>

            <ChartCard
              title="Revenue trends"
              description="Invoiced revenue per month from billing records."
              action={
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <TrendingUp className="h-3.5 w-3.5 text-accent" />
                  Invoiced
                </span>
              }
            >
              {revenueTrend.length === 0 ? (
                <EmptyChart message="No invoices recorded yet." />
              ) : (
                <BarRows
                  rows={revenueTrend.map((month) => ({
                    key: month.month,
                    label: month.month,
                    value: month.amountCents,
                    percent: Math.round((month.amountCents / maxRevenue) * 100),
                    barClass: 'grad-primary',
                    valueLabel: `${formatCents(month.amountCents)} · ${formatNumber(month.invoiceCount)} invoices`,
                  }))}
                />
              )}
            </ChartCard>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Campaign activity</CardTitle>
              <p className="text-sm text-muted-foreground">
                Recently created campaigns platform-wide with their operational status.
              </p>
            </CardHeader>
            <CardContent>
              {(data.campaignActivity ?? []).length === 0 ? (
                <EmptyChart message="No campaign activity in this range." />
              ) : (
                <Table className="min-w-[720px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Campaign</TableHead>
                      <TableHead>Workspace</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Emails sent</TableHead>
                      <TableHead>Created</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.campaignActivity.map((row) => (
                      <TableRow key={row.campaignId}>
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {row.workspaceName}
                        </TableCell>
                        <TableCell>
                          <Badge variant={campaignTone(row.status)}>{row.status}</Badge>
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {formatNumber(row.sent)}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(row.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>Plan mix snapshot</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Read-only view of the platforms plan distribution.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Megaphone className="h-3.5 w-3.5 text-accent" />
                {formatDate(data.fromIso)} – {formatDate(data.toIso)}
              </span>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {distribution.map((entry) => (
                  <Badge key={entry.planId} variant={planTone(entry.planId)}>
                    {planLabel(entry.planId)}: {formatNumber(entry.count)}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}

interface BarRow {
  key: string;
  label: string;
  value: number;
  percent: number;
  barClass: string;
  valueLabel: string;
  secondary?: { percent: number } | undefined;
}

function BarRows({ rows }: { rows: BarRow[] }) {
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.key} className="grid grid-cols-12 items-center gap-3 text-xs">
          <span className="col-span-3 font-mono text-muted-foreground sm:col-span-2">
            {row.label}
          </span>
          <div className="col-span-9 space-y-1 sm:col-span-7">
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div
                className={`${row.barClass} h-full rounded-full transition-[width] duration-300`}
                style={{ width: `${row.percent}%` }}
                title={`${row.label}: ${row.valueLabel}`}
              />
            </div>
            {row.secondary && (
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-danger transition-[width] duration-300"
                  style={{ width: `${row.secondary.percent}%` }}
                />
              </div>
            )}
          </div>
          <span className="col-span-12 text-right tabular-nums text-muted-foreground sm:col-span-3">
            {row.valueLabel}
          </span>
        </div>
      ))}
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
