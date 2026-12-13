'use client';

import {
  AlertTriangle,
  MailCheck,
  MessageSquareReply,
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
  CardDescription,
  CardHeader,
  CardTitle,
  MetricCardSkeleton,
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
    },
    {
      label: 'Active Campaigns',
      value: String(activeCampaignsCount),
      subtext: `${campaigns.length} total campaigns`,
      icon: Send,
    },
    {
      label: 'Accepted by Provider',
      value: (analytics?.overview.acceptedByProvider ?? 0).toLocaleString(),
      subtext: 'Last 7 days',
      icon: MailCheck,
    },
    {
      label: 'Replies',
      value: (analytics?.overview.replied ?? 0).toLocaleString(),
      subtext: `${analytics?.overview.replyRatePercent ?? 0}% reply rate`,
      icon: MessageSquareReply,
    },
    {
      label: 'Bounce Rate',
      value: `${analytics?.overview.bounceRatePercent ?? 0}%`,
      subtext: `${analytics?.overview.bounced ?? 0} bounced (7d)`,
      icon: AlertTriangle,
    },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Overview"
          description={
            activeWorkspace
              ? `Active workspace: ${activeWorkspace.name} (${activeWorkspace.role})`
              : 'Create or select a workspace to manage your outreach.'
          }
          actions={
            <>
              <Link href="/settings/workspace">
                <Button variant="secondary">Workspace settings</Button>
              </Link>
              <Link href="/workspaces/new">
                <Button>New workspace</Button>
              </Link>
            </>
          }
        />

        {pendingInvitations && pendingInvitations.length > 0 && (
          <Card className="border-blue-500/30 bg-blue-500/5">
            <CardHeader>
              <CardTitle>Pending Workspace Invitations</CardTitle>
              <CardDescription>
                Accept or reject invitations addressed to {session?.user.email}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pendingInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {inv.workspaceName} <Badge variant="info">{inv.role}</Badge>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Invited by {inv.invitedByEmail ?? 'a workspace admin'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => void acceptInvitation.mutateAsync(inv.id)}
                      disabled={acceptInvitation.isPending}
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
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
                  <Card key={metric.label} className="p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        {metric.label}
                      </span>
                      <Icon className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                      {metric.value}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {metric.subtext}
                    </p>
                  </Card>
                );
              })}
        </div>

        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>7-Day Outreach Activity</CardTitle>
              <CardDescription>
                Daily provider-accepted sends vs. replies
              </CardDescription>
            </div>
            <Link
              href="/analytics"
              className="text-xs font-medium text-foreground hover:underline"
            >
              View full analytics →
            </Link>
          </CardHeader>
          <CardContent>
            <div className="flex h-48 items-end justify-between gap-3 pt-4">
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
                    className="flex flex-1 flex-col items-center gap-2"
                  >
                    <div className="flex h-36 w-full items-end justify-center gap-1">
                      <div
                        title={`${point.acceptedByProvider} accepted`}
                        style={{ height: `${sentPct}%` }}
                        className="w-4 rounded-t-md bg-foreground/85 sm:w-6"
                      />
                      <div
                        title={`${point.replied} replies`}
                        style={{ height: `${replyPct}%` }}
                        className="w-2.5 rounded-t-md bg-blue-500 sm:w-3"
                      />
                    </div>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {point.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
