'use client';

import { Info } from 'lucide-react';
import { useState } from 'react';
import type { AnalyticsDateRange } from '@coldreach/shared';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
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
import { useAnalyticsDashboard } from '@/features/analytics/use-analytics';
import { useSession } from '@/features/auth/use-auth';
import { ApiError } from '@/lib/api-client';

export default function AnalyticsPage() {
  const { data: session } = useSession();
  const workspaceId = session?.activeWorkspaceId ?? null;
  const [range, setRange] = useState<AnalyticsDateRange>('7D');

  const { data, isLoading, isError, error } = useAnalyticsDashboard(
    workspaceId,
    range,
  );

  const maxDaily = Math.max(
    ...(data?.dailyActivity.map((d) =>
      Math.max(d.acceptedByProvider, d.queued, d.replied, d.bounced),
    ) ?? [1]),
    1,
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Analytics"
          description="Workspace outreach volume, verified deliveries, reply trends, and account health."
          actions={
            <Tabs
              value={range}
              onValueChange={(v) => setRange(v as AnalyticsDateRange)}
              defaultValue="7D"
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <MetricCardSkeleton key={i} />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-600 dark:text-red-400">
            {error instanceof ApiError
              ? error.message
              : 'Unable to load analytics.'}
          </div>
        ) : data ? (
          <>
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
              <span>{data.overview.deliverySemanticsNote}</span>
            </div>

            {/* Overview Metrics */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Accepted by Provider
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {data.overview.acceptedByProvider.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Queued: {data.overview.queued.toLocaleString()}
                </p>
              </Card>

              <Card className="p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Confirmed Deliveries
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {data.overview.confirmedDeliveries.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Provider-verified delivery events
                </p>
              </Card>

              <Card className="p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Replies
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {data.overview.replied.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Reply rate: {data.overview.replyRatePercent}%
                </p>
              </Card>

              <Card className="p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Bounces & Failures
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {data.overview.bounced.toLocaleString()} /{' '}
                  {data.overview.failed.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Bounce rate: {data.overview.bounceRatePercent}% · Unsub:{' '}
                  {data.overview.unsubscribed}
                </p>
              </Card>
            </div>

            {/* Daily Activity, Reply & Bounce Trends */}
            <Card>
              <CardHeader>
                <CardTitle>Daily Activity, Reply & Bounce Trends ({range})</CardTitle>
                <CardDescription>
                  Provider-accepted sends, replies, and bounces per UTC day
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {data.dailyActivity.slice(-14).map((point) => {
                    const accPct = Math.round(
                      (point.acceptedByProvider / maxDaily) * 100,
                    );
                    return (
                      <div
                        key={point.date}
                        className="grid grid-cols-12 items-center gap-3 text-xs"
                      >
                        <span className="col-span-3 font-mono text-muted-foreground sm:col-span-2">
                          {point.date}
                        </span>
                        <div className="col-span-5 h-3 overflow-hidden rounded-full bg-muted sm:col-span-7">
                          <div
                            style={{ width: `${accPct}%` }}
                            className="h-full rounded-full bg-foreground"
                          />
                        </div>
                        <span className="col-span-4 text-right text-muted-foreground sm:col-span-3">
                          {point.acceptedByProvider} acc · {point.replied} rep ·{' '}
                          {point.bounced} bnc
                        </span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Campaign Comparison */}
            <Card>
              <CardHeader>
                <CardTitle>Campaign Comparison</CardTitle>
                <CardDescription>
                  Performance across workspace campaigns in the selected window
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.campaigns.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No campaigns in this workspace yet.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Campaign</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Enrolled</TableHead>
                        <TableHead>Accepted</TableHead>
                        <TableHead>Delivered</TableHead>
                        <TableHead>Replies</TableHead>
                        <TableHead>Bounced</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.campaigns.map((c) => (
                        <TableRow key={c.campaignId}>
                          <TableCell className="font-medium">{c.name}</TableCell>
                          <TableCell>
                            <Badge>{c.status}</Badge>
                          </TableCell>
                          <TableCell>{c.enrolledLeads}</TableCell>
                          <TableCell>{c.acceptedByProvider}</TableCell>
                          <TableCell>{c.confirmedDeliveries}</TableCell>
                          <TableCell>
                            {c.replied} ({c.replyRatePercent}%)
                          </TableCell>
                          <TableCell>{c.bounced}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            {/* Sending Account Analytics */}
            <Card>
              <CardHeader>
                <CardTitle>Sending Account Analytics</CardTitle>
                <CardDescription>
                  Per-inbox provider acceptance, bounces, and failures
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.sendingAccounts.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No sending accounts connected yet.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Account</TableHead>
                        <TableHead>Provider</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Accepted</TableHead>
                        <TableHead>Bounced</TableHead>
                        <TableHead>Failed</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.sendingAccounts.map((acc) => (
                        <TableRow key={acc.accountId}>
                          <TableCell className="font-medium">
                            {acc.emailAddress}
                          </TableCell>
                          <TableCell>
                            <Badge>{acc.provider}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge>{acc.status}</Badge>
                          </TableCell>
                          <TableCell>{acc.acceptedByProvider}</TableCell>
                          <TableCell>{acc.bounced}</TableCell>
                          <TableCell>{acc.failed}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
