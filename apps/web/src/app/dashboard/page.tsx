'use client';

import {
  AlertTriangle,
  ArrowRight,
  LayoutDashboard,
  MailCheck,
  MessageSquareReply,
  Plus,
  Send,
  Users,
} from 'lucide-react';
import Link from 'next/link';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Button,
  Card,
  CardContent,
  ChartCard,
  EmptyState,
  MetricCardSkeleton,
  StatCard,
} from '@/components/ui';
import { useAnalyticsDashboard } from '@/features/analytics/use-analytics';
import { useSession } from '@/features/auth/use-auth';
import { useCampaigns } from '@/features/campaigns/use-campaigns';
import { useLeads } from '@/features/leads/use-leads';

export default function DashboardPage() {
  const { isLoading: sessionLoading } = useSession();

  const { data: analytics, isLoading: analyticsLoading } = useAnalyticsDashboard('7D');
  const { data: leadsPage } = useLeads({ page: 1, pageSize: 1 });
  const { data: campaigns = [] } = useCampaigns();

  const activeCampaignsCount = campaigns.filter(
    (c) => c.status === 'ACTIVE' || c.status === 'SCHEDULED',
  ).length;
  const totalLeadsCount = leadsPage?.meta.totalItems ?? 0;
  const recentCampaigns = [...campaigns]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);

  const maxAccepted = Math.max(
    ...(analytics?.dailyActivity.map((d) => d.acceptedByProvider) ?? [1]),
    1,
  );

  const metricCards = [
    {
      label: 'Total Leads',
      value: totalLeadsCount.toLocaleString(),
      subtext: 'Across all lists',
      icon: Users,
      tone: 'indigo' as const,
    },
    {
      label: 'Active Campaigns',
      value: String(activeCampaignsCount),
      subtext: `${campaigns.length} total campaigns`,
      icon: Send,
      tone: 'violet' as const,
    },
    {
      label: 'Accepted by Provider',
      value: (analytics?.overview.acceptedByProvider ?? 0).toLocaleString(),
      subtext: 'Last 7 days',
      icon: MailCheck,
      tone: 'cyan' as const,
    },
    {
      label: 'Replies',
      value: (analytics?.overview.replied ?? 0).toLocaleString(),
      subtext: `${analytics?.overview.replyRatePercent ?? 0}% reply rate`,
      icon: MessageSquareReply,
      tone: 'emerald' as const,
    },
    {
      label: 'Bounce Rate',
      value: `${analytics?.overview.bounceRatePercent ?? 0}%`,
      subtext: `${analytics?.overview.bounced ?? 0} bounced (7d)`,
      icon: AlertTriangle,
      tone: 'rose' as const,
    },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Overview"
          icon={<LayoutDashboard className="h-5 w-5" />}
          title="Overview"
          description="Your outreach activity and pipeline at a glance."
          actions={
            <>
              <Link href="/leads">
                <Button variant="secondary">
                  <Plus className="h-4 w-4" />
                  Leads
                </Button>
              </Link>
              <Link href="/campaigns">
                <Button>
                  <Send className="h-4 w-4" />
                  Campaigns
                </Button>
              </Link>
            </>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {sessionLoading || analyticsLoading
            ? Array.from({ length: 5 }).map((_, idx) => (
                <MetricCardSkeleton key={idx} />
              ))
            : metricCards.map((metric) => {
                const Icon = metric.icon;
                return (
                  <StatCard
                    key={metric.label}
                    label={metric.label}
                    value={metric.value}
                    hint={metric.subtext}
                    tone={metric.tone}
                    icon={<Icon className="h-4 w-4" />}
                  />
                );
              })}
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          <ChartCard
            className="xl:col-span-2"
            title="7-day outreach activity"
            description="Provider-accepted sends and replies recorded for your account."
            action={
              <Link
                href="/analytics"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                Full analytics
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {(analytics?.dailyActivity.length ?? 0) === 0 ? (
              <EmptyState
                className="border-none bg-transparent py-8 shadow-none"
                title="No activity yet"
                description="Accepted sends and replies will appear here after campaigns run."
              />
            ) : (
              <div>
                <div className="mb-4 flex flex-wrap items-center gap-4 text-xs font-medium text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="grad-primary h-2.5 w-2.5 rounded-full" />
                    Accepted
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-accent-cyan" />
                    Replies
                  </span>
                </div>
                <div className="relative flex h-56 items-end justify-between gap-1.5 border-b border-border pt-4 sm:gap-2">
                  <div className="pointer-events-none absolute inset-x-0 top-4 bottom-7 flex flex-col justify-between">
                    <span className="border-t border-dashed border-border/70" />
                    <span className="border-t border-dashed border-border/70" />
                    <span className="border-t border-dashed border-border/70" />
                    <span className="border-t border-border" />
                  </div>
                  {(analytics?.dailyActivity ?? []).map((point) => {
                    const sentPct = Math.round(
                      (point.acceptedByProvider / maxAccepted) * 100,
                    );
                    const replyPct =
                      point.replied > 0
                        ? Math.max(
                            Math.round(((point.replied * 10) / maxAccepted) * 100),
                            6,
                          )
                        : 0;
                    return (
                      <div
                        key={point.date}
                        className="relative z-10 flex flex-1 flex-col items-center gap-2"
                      >
                        <div className="flex h-40 w-full items-end justify-center gap-1">
                          <div
                            title={`${point.acceptedByProvider} accepted`}
                            style={{ height: `${sentPct}%` }}
                            className="grad-primary w-3 rounded-t-md transition-[height] duration-300 sm:w-5"
                          />
                          <div
                            title={`${point.replied} replies`}
                            style={{ height: `${replyPct}%` }}
                            className="w-2 rounded-t-md bg-accent-cyan transition-[height] duration-300 sm:w-2.5"
                          />
                        </div>
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {point.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </ChartCard>

          <Card>
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight">Recent campaigns</h2>
              <Link href="/campaigns" className="text-xs font-medium text-accent hover:underline">
                View all
              </Link>
            </div>
            {recentCampaigns.length === 0 ? (
              <EmptyState
                className="border-none bg-transparent px-0 py-6 shadow-none"
                icon={<Send className="h-5 w-5" />}
                title="No campaigns yet"
                description="Create a sequence when you are ready to start outreach."
                action={
                  <Link href="/campaigns">
                    <Button size="sm">Open campaigns</Button>
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-2">
                {recentCampaigns.map((campaign) => (
                  <li key={campaign.id}>
                    <Link
                      href="/campaigns"
                      className="group flex items-center gap-3 rounded-xl border border-border px-3 py-2.5 transition-colors hover:border-accent/30 hover:bg-accent-soft/40"
                    >
                      <span className="grad-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-semibold text-white">
                        {campaign.name.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{campaign.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {campaign.sentCount} sent · {campaign.repliedCount} replied
                        </span>
                      </span>
                      <Badge
                        variant={
                          campaign.status === 'ACTIVE'
                            ? 'success'
                            : campaign.status === 'PAUSED'
                              ? 'warning'
                              : 'info'
                        }
                      >
                        {campaign.status}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <CardContent className="mt-4 border-t border-border pt-4">
              <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Quick actions
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Link href="/leads">
                  <Button variant="secondary" size="sm" className="w-full">
                    Add leads
                  </Button>
                </Link>
                <Link href="/email-accounts">
                  <Button variant="secondary" size="sm" className="w-full">
                    Connect inbox
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
