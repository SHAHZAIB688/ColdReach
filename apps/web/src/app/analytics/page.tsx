'use client';

import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Info,
  Mail,
  MailCheck,
  Megaphone,
  MessageSquareReply,
} from 'lucide-react';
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
  ChartCard,
  MetricCardSkeleton,
  StatCard,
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
          icon={<BarChart3 className="h-5 w-5" />}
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
          <div className="flex items-start gap-3 rounded-2xl border border-red-500/25 bg-red-500/10 p-5 text-sm text-red-600 shadow-card dark:text-red-400">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {error instanceof ApiError
                ? error.message
                : 'Unable to load analytics.'}
            </span>
          </div>
        ) : data ? (
          <>
            <div className="flex items-start gap-2.5 rounded-2xl border border-accent/20 bg-accent-soft/40 px-4 py-3 text-xs text-muted-foreground shadow-card">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <span>{data.overview.deliverySemanticsNote}</span>
            </div>

            {/* Overview Metrics */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Accepted by provider"
                value={data.overview.acceptedByProvider.toLocaleString()}
                hint={`Queued: ${data.overview.queued.toLocaleString()}`}
                tone="indigo"
                icon={<MailCheck className="h-4 w-4" />}
              />
              <StatCard
                label="Confirmed deliveries"
                value={data.overview.confirmedDeliveries.toLocaleString()}
                hint="Provider-verified delivery events"
                tone="emerald"
                icon={<CheckCircle2 className="h-4 w-4" />}
              />
              <StatCard
                label="Replies"
                value={data.overview.replied.toLocaleString()}
                hint={`Reply rate: ${data.overview.replyRatePercent}%`}
                tone="cyan"
                icon={<MessageSquareReply className="h-4 w-4" />}
              />
              <StatCard
                label="Bounces and failures"
                value={`${data.overview.bounced.toLocaleString()} / ${data.overview.failed.toLocaleString()}`}
                hint={`Bounce rate: ${data.overview.bounceRatePercent}% · Unsub: ${data.overview.unsubscribed}`}
                tone="rose"
                icon={<AlertTriangle className="h-4 w-4" />}
              />
            </div>

            {/* Daily Activity, Reply & Bounce Trends */}
            <ChartCard
              title={`Daily activity (${range})`}
              description="Provider-accepted sends, replies, and bounces per UTC day."
              action={
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <span className="grad-accent h-2.5 w-2.5 rounded-full" />
                  Accepted
                </span>
              }
            >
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
                        <div className="col-span-5 h-2.5 overflow-hidden rounded-full bg-muted sm:col-span-7">
                          <div
                            style={{ width: `${accPct}%` }}
                            title={`${point.acceptedByProvider} accepted`}
                            className="grad-accent h-full rounded-full transition-[width] duration-300"
                          />
                        </div>
                        <span className="col-span-4 text-right tabular-nums text-muted-foreground sm:col-span-3">
                          {point.acceptedByProvider} acc · {point.replied} rep ·{' '}
                          {point.bounced} bnc
                        </span>
                      </div>
                    );
                  })}
                </div>
            </ChartCard>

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
                  <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-surface-muted/40 px-6 py-12 text-center">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <Megaphone className="h-5 w-5" />
                    </span>
                    <p className="text-sm text-muted-foreground">
                      No campaigns in this workspace yet.
                    </p>
                  </div>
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
                  <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-surface-muted/40 px-6 py-12 text-center">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <Mail className="h-5 w-5" />
                    </span>
                    <p className="text-sm text-muted-foreground">
                      No sending accounts connected yet.
                    </p>
                  </div>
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
