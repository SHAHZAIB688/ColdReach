'use client';

import { Info, Package } from 'lucide-react';

import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  MetricCardSkeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { AdminErrorBanner } from '@/features/admin/admin-ui';
import { useAdminPlans } from '@/features/admin/use-admin';
import { formatCents, formatNumber, planTone } from '@/features/admin/admin-utils';

export default function AdminPlansPage() {
  const { data: plans = [], isLoading, isError, error } = useAdminPlans();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Monetization"
        icon={<Package className="h-5 w-5" />}
        title="Subscription Plans"
        description="Plan catalog with live subscriber counts and recurring revenue contribution."
      />

      <div className="flex items-start gap-2.5 rounded-2xl border border-accent/20 bg-accent-soft/40 px-4 py-3 text-xs text-muted-foreground shadow-card">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <span>
          Plan definitions are sourced from the shared billing catalog used by the customer billing
          flow, so pricing and limits stay identical between the admin panel and the workspace
          billing page. Editing plan pricing requires a plans table and admin plan-mutation API,
          which do not exist in the current schema.
        </span>
      </div>

      {isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load subscription plans." />
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <MetricCardSkeleton key={index} />
          ))}
        </div>
      ) : plans.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No plans available"
          description="The billing catalog returned no plans."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {plans.map((plan) => (
              <Card key={plan.id} className="flex flex-col">
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle>{plan.name}</CardTitle>
                    <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
                      {plan.monthlyPriceCents === 0
                        ? 'Free'
                        : `${formatCents(plan.monthlyPriceCents)}/mo`}
                    </p>
                  </div>
                  <Badge variant={planTone(plan.id)}>{plan.id}</Badge>
                </CardHeader>
                <CardContent className="flex-1">
                  <p className="text-sm text-muted-foreground">{plan.description}</p>
                  <dl className="mt-4 space-y-1.5 text-xs">
                    <LimitRow label="Team members" value={plan.limits.teamMembers} />
                    <LimitRow label="Leads" value={plan.limits.leads} />
                    <LimitRow label="Email accounts" value={plan.limits.emailAccounts} />
                    <LimitRow label="Active campaigns" value={plan.limits.activeCampaigns} />
                    <LimitRow label="Monthly emails" value={plan.limits.monthlyEmails} />
                    <LimitRow
                      label="Verification credits"
                      value={plan.limits.verificationCredits}
                    />
                  </dl>
                  <div className="mt-4 space-y-2 border-t border-border pt-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Workspaces</span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {formatNumber(plan.subscriberCount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">MRR</span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {formatCents(plan.mrrCents)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Catalog comparison</CardTitle>
              <p className="text-sm text-muted-foreground">
                Read-only comparison of every plan available on the platform.
              </p>
            </CardHeader>
            <CardContent>
              <Table className="min-w-[760px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead>
                    <TableHead>Monthly price</TableHead>
                    <TableHead>Workspaces</TableHead>
                    <TableHead>MRR</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.map((plan) => (
                    <TableRow key={plan.id}>
                      <TableCell>
                        <Badge variant={planTone(plan.id)}>{plan.name}</Badge>
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {plan.monthlyPriceCents === 0
                          ? 'Free'
                          : formatCents(plan.monthlyPriceCents)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatNumber(plan.subscriberCount)}
                      </TableCell>
                      <TableCell className="tabular-nums">{formatCents(plan.mrrCents)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function LimitRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums text-foreground">{formatNumber(value)}</dd>
    </div>
  );
}
