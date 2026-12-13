'use client';

import {
  BarChart3,
  Building2,
  Gauge,
  Mail,
  Megaphone,
  RefreshCw,
  Send,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import type { PlanId } from '@coldreach/shared';

import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
import { useAdminStats } from '@/features/admin/use-admin';
import { formatCents, formatNumber, planLabel, planTone } from '@/features/admin/admin-utils';

const PLAN_ORDER: PlanId[] = ['free', 'starter', 'pro', 'business'];

export default function AdminDashboardPage() {
  const router = useRouter();
  const { data: stats, isLoading, isError, error } = useAdminStats();

  const distribution = PLAN_ORDER.map((planId) => ({
    planId,
    count: stats?.subscriptionsByPlan[planId] ?? 0,
  }));
  const maxDistribution = Math.max(...distribution.map((entry) => entry.count), 1);
  const totalDistribution = distribution.reduce((sum, entry) => sum + entry.count, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Super Admin"
        icon={<Gauge className="h-5 w-5" />}
        title="Platform Overview"
        description="Monitor and manage your ColdReach platform from one centralized workspace."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => router.push('/admin/analytics')}>
              <BarChart3 className="h-4 w-4" />
              Platform analytics
            </Button>
            <Button onClick={() => router.push('/admin/users')}>
              <Users className="h-4 w-4" />
              Manage users
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <MetricCardSkeleton key={index} />
          ))}
        </div>
      ) : isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load platform statistics." />
      ) : stats ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              label="Registered Users"
              value={formatNumber(stats.totalUsers)}
              hint={`${formatNumber(stats.newUsers30d)} new in 30d · ${formatNumber(stats.suspendedUsers)} suspended`}
              tone="indigo"
              icon={<Users className="h-4 w-4" />}
            />
            <StatCard
              label="Workspaces"
              value={formatNumber(stats.totalWorkspaces)}
              hint={`${formatNumber(stats.newWorkspaces30d)} new in 30d · ${formatNumber(stats.suspendedWorkspaces)} suspended`}
              tone="violet"
              icon={<Building2 className="h-4 w-4" />}
            />
            <StatCard
              label="Active Subscriptions"
              value={formatNumber(stats.activeSubscriptions)}
              hint="Trialing, active, and past-due workspaces"
              tone="emerald"
              icon={<RefreshCw className="h-4 w-4" />}
            />
            <StatCard
              label="Campaigns"
              value={formatNumber(stats.totalCampaigns)}
              hint={`${formatNumber(stats.activeCampaigns)} currently active`}
              tone="cyan"
              icon={<Megaphone className="h-4 w-4" />}
            />
            <StatCard
              label="Emails Sent (30d)"
              value={formatNumber(stats.emailsSent30d)}
              hint={`${formatNumber(stats.totalLeads)} leads stored platform-wide`}
              tone="indigo"
              icon={<Send className="h-4 w-4" />}
            />
            <StatCard
              label="Monthly Recurring Revenue"
              value={formatCents(stats.mrrCents, stats.revenueCurrency)}
              hint={`Derived from ${formatNumber(stats.activeSubscriptions)} active paid plans`}
              tone="rose"
              icon={<TrendingUp className="h-4 w-4" />}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Subscription distribution</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Workspaces per plan, computed from live subscription records.
                </p>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {distribution.map((entry) => {
                    const percent = Math.round((entry.count / maxDistribution) * 100);
                    return (
                      <div key={entry.planId} className="grid grid-cols-12 items-center gap-3">
                        <span className="col-span-3 sm:col-span-2">
                          <Badge variant={planTone(entry.planId)}>{planLabel(entry.planId)}</Badge>
                        </span>
                        <div className="col-span-6 h-2.5 overflow-hidden rounded-full bg-muted sm:col-span-7">
                          <div
                            className="grad-primary h-full rounded-full transition-[width] duration-300"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <span className="col-span-3 text-right text-sm tabular-nums text-muted-foreground sm:col-span-3">
                          {formatNumber(entry.count)} workspaces
                        </span>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Platform health</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Operational signals across the platform.
                </p>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  <HealthRow
                    icon={<UserCheck className="h-4 w-4 text-accent" />}
                    label="Email verifications (30d)"
                    value={formatNumber(stats.verifications30d)}
                  />
                  <HealthRow
                    icon={<ShieldAlert className="h-4 w-4 text-danger" />}
                    label="Suspended users"
                    value={formatNumber(stats.suspendedUsers)}
                  />
                  <HealthRow
                    icon={<Building2 className="h-4 w-4 text-accent" />}
                    label="Suspended workspaces"
                    value={formatNumber(stats.suspendedWorkspaces)}
                  />
                  <HealthRow
                    icon={<Send className="h-4 w-4 text-accent" />}
                    label="Active campaigns"
                    value={formatNumber(stats.activeCampaigns)}
                  />
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => router.push('/admin/providers')}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Provider health
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => router.push('/admin/revenue')}
                  >
                    <TrendingUp className="h-3.5 w-3.5" />
                    Revenue
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>Plan breakdown</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Subscriber counts and share per plan.
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => router.push('/admin/plans')}>
                View plans
              </Button>
            </CardHeader>
            <CardContent>
              <Table className="min-w-[560px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead>
                    <TableHead>Workspaces</TableHead>
                    <TableHead>Share</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {distribution.map((entry) => {
                    const share =
                      totalDistribution === 0
                        ? 0
                        : Math.round((entry.count / totalDistribution) * 100);
                    return (
                      <TableRow key={entry.planId}>
                        <TableCell>
                          <Badge variant={planTone(entry.planId)}>{planLabel(entry.planId)}</Badge>
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {formatNumber(entry.count)}
                        </TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {share}%
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}

function HealthRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/50 px-3 py-2.5">
      <span className="flex items-center gap-2 text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="font-semibold tabular-nums text-foreground">{value}</span>
    </div>
  );
}
