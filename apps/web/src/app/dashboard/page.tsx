'use client';

import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  LayoutDashboard,
  MailCheck,
  MailPlus,
  MessageSquareReply,
  Plus,
  Send,
  ShieldCheck,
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
  CardDescription,
  CardHeader,
  CardTitle,
  ChartCard,
  EmptyState,
  MetricCardSkeleton,
  StatCard,
} from '@/components/ui';
import { useAnalyticsDashboard } from '@/features/analytics/use-analytics';
import { useSession } from '@/features/auth/use-auth';
import { useCampaigns } from '@/features/campaigns/use-campaigns';
import { useLeads } from '@/features/leads/use-leads';
import {
  useAcceptInvitation,
  usePendingInvitations,
  useRejectInvitation,
} from '@/features/workspaces/use-workspaces';

export default function DashboardPage() {
  const { data: session, isLoading: sessionLoading } = useSession();
  const activeWorkspace = session?.workspaces.find(
    (w) => w.id === session.activeWorkspaceId,
  );
  const workspaceId = activeWorkspace?.id ?? null;

  const { data: pendingInvitations } = usePendingInvitations(Boolean(session));
  const acceptInvitation = useAcceptInvitation();
  const rejectInvitation = useRejectInvitation();

  const { data: analytics, isLoading: analyticsLoading } = useAnalyticsDashboard(
    workspaceId,
    '7D',
  );
  const { data: leadsPage } = useLeads(workspaceId, { page: 1, pageSize: 1 });
  const { data: campaigns = [] } = useCampaigns(workspaceId);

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
      subtext: 'Workspace contacts',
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
          eyebrow="Workspace"
          icon={<LayoutDashboard className="h-5 w-5" />}
          title={activeWorkspace ? `Welcome back to ${activeWorkspace.name}` : 'Overview'}
          description={
            activeWorkspace
              ? `You are signed in as ${activeWorkspace.role.toLowerCase()}. Figures below come from this workspace.`
              : 'Create or select a workspace to manage your outreach.'
          }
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

        {activeWorkspace && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl border border-border bg-surface px-5 py-4 shadow-card">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Building2 className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  Workspace
                </p>
                <p className="text-sm font-semibold text-foreground">{activeWorkspace.name}</p>
              </div>
            </div>
            <span className="hidden h-9 w-px bg-border sm:block" />
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-tint-cyan text-accent-cyan">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  Your role
                </p>
                <p className="text-sm font-semibold text-foreground">{activeWorkspace.role}</p>
              </div>
            </div>
            <span className="hidden h-9 w-px bg-border sm:block" />
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-tint-lavender text-accent-violet">
                <CalendarDays className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                  Reporting window
                </p>
                <p className="text-sm font-semibold text-foreground">Last 7 days</p>
              </div>
            </div>
          </div>
        )}

        {pendingInvitations && pendingInvitations.length > 0 && (
          <Card className="border-accent/20 bg-accent-soft/50">
            <CardHeader className="flex flex-row items-start gap-3 space-y-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-accent shadow-sm">
                <MailPlus className="h-4 w-4" />
              </span>
              <div className="space-y-1.5">
                <CardTitle>Pending Workspace Invitations</CardTitle>
                <CardDescription>
                  Accept or reject invitations addressed to {session?.user.email}.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {pendingInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/15 bg-surface p-3 shadow-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-tint-lavender text-xs font-semibold text-accent-violet">
                      {inv.workspaceName.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {inv.workspaceName} <Badge variant="info">{inv.role}</Badge>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Invited by {inv.invitedByEmail ?? 'a workspace admin'}
                      </p>
                    </div>
                  </div>
                  <div className="flex w-full items-center gap-2 sm:w-auto">
                    <Button
                      size="sm"
                      className="flex-1 sm:flex-none"
                      onClick={() => void acceptInvitation.mutateAsync(inv.id)}
                      disabled={acceptInvitation.isPending}
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1 sm:flex-none"
                      onClick={() => void rejectInvitation.mutateAsync(inv.id)}
                      disabled={rejectInvitation.isPending}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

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
            description="Provider-accepted sends and replies recorded for this workspace."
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
