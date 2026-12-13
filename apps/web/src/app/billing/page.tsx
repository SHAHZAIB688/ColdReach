'use client';

import { Check, CreditCard, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import type { PlanId } from '@coldreach/shared';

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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { useSession } from '@/features/auth/use-auth';
import {
  useBillingOverview,
  useCancelSubscription,
  useCreateBillingPortal,
  useCreateCheckout,
  useUpdateSubscription,
} from '@/features/billing/use-billing';
import { ApiError } from '@/lib/api-client';

export default function BillingPage() {
  const { data: session } = useSession();
  const activeWorkspace = session?.workspaces.find(
    (w) => w.id === session.activeWorkspaceId,
  );
  const workspaceId = activeWorkspace?.id ?? null;
  const canManageBilling =
    activeWorkspace?.role === 'OWNER' || activeWorkspace?.role === 'ADMIN';

  const { data, isLoading, isError, error } = useBillingOverview(workspaceId);
  const createCheckout = useCreateCheckout(workspaceId);
  const createPortal = useCreateBillingPortal(workspaceId);
  const updateSubscription = useUpdateSubscription(workspaceId);
  const cancelSubscription = useCancelSubscription(workspaceId);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const handleSelectPlan = async (planId: PlanId) => {
    if (!data) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      if (data.subscription.id && data.subscription.planId !== 'free') {
        await updateSubscription.mutateAsync({ planId });
        setActionSuccess(`Subscription updated to ${planId}.`);
      } else if (planId !== 'free') {
        const res = await createCheckout.mutateAsync({ planId });
        window.location.href = res.checkoutUrl;
      }
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Unable to update subscription.',
      );
    }
  };

  const handleOpenPortal = async () => {
    setActionError(null);
    try {
      const res = await createPortal.mutateAsync();
      window.location.href = res.portalUrl;
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Unable to open billing portal.',
      );
    }
  };

  const handleCancel = async () => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await cancelSubscription.mutateAsync({ immediate: false });
      setActionSuccess('Subscription scheduled for cancellation at period end.');
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Unable to cancel subscription.',
      );
    }
  };

  const usageRows = data
    ? [
        {
          label: 'Team Members',
          used: data.usage.teamMembers,
          limit: data.currentPlan.limits.teamMembers,
        },
        {
          label: 'Leads Stored',
          used: data.usage.leads,
          limit: data.currentPlan.limits.leads,
        },
        {
          label: 'Email Accounts',
          used: data.usage.emailAccounts,
          limit: data.currentPlan.limits.emailAccounts,
        },
        {
          label: 'Active Campaigns',
          used: data.usage.activeCampaigns,
          limit: data.currentPlan.limits.activeCampaigns,
        },
        {
          label: 'Monthly Emails',
          used: data.usage.monthlyEmails,
          limit: data.currentPlan.limits.monthlyEmails,
        },
        {
          label: 'Verification Credits',
          used: data.usage.verificationCredits,
          limit: data.currentPlan.limits.verificationCredits,
        },
      ]
    : [];

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Billing & Subscription"
          description="Manage workspace plan limits, usage quotas, and invoice history."
          actions={
            canManageBilling && data?.subscription.id ? (
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  onClick={() => void handleOpenPortal()}
                  disabled={createPortal.isPending}
                >
                  <ExternalLink className="h-4 w-4" />
                  Billing portal
                </Button>
                {data.subscription.planId !== 'free' &&
                  !data.subscription.cancelAtPeriodEnd && (
                    <Button
                      variant="danger"
                      onClick={() => void handleCancel()}
                      disabled={cancelSubscription.isPending}
                    >
                      Cancel plan
                    </Button>
                  )}
              </div>
            ) : undefined
          }
        />

        {actionError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-600 dark:text-red-400">
            {actionError}
          </div>
        )}
        {actionSuccess && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
            {actionSuccess}
          </div>
        )}

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <MetricCardSkeleton key={i} />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-600 dark:text-red-400">
            {error instanceof ApiError
              ? error.message
              : 'Unable to load billing information.'}
          </div>
        ) : data ? (
          <>
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-muted-foreground" />
                      Current Plan: {data.currentPlan.name}
                    </CardTitle>
                    <CardDescription>
                      {data.currentPlan.description}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        data.subscription.status === 'ACTIVE'
                          ? 'success'
                          : data.subscription.status === 'PAST_DUE'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {data.subscription.status}
                    </Badge>
                    {data.subscription.cancelAtPeriodEnd && (
                      <Badge variant="warning">Cancels at period end</Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {usageRows.map((item) => {
                  const pct = Math.min(
                    100,
                    Math.round((item.used / Math.max(item.limit, 1)) * 100),
                  );
                  return (
                    <div
                      key={item.label}
                      className="space-y-2 rounded-lg border border-border p-4"
                    >
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">{item.label}</span>
                        <span className="font-medium text-foreground">
                          {item.used.toLocaleString()} /{' '}
                          {item.limit.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full ${
                            pct >= 90 ? 'bg-red-500' : 'bg-foreground'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {data.plans.map((plan) => {
                const isCurrent = data.currentPlan.id === plan.id;
                return (
                  <Card
                    key={plan.id}
                    className={
                      isCurrent ? 'border-accent ring-1 ring-accent/20' : ''
                    }
                  >
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle>{plan.name}</CardTitle>
                        {isCurrent && <Badge variant="info">Current</Badge>}
                      </div>
                      <CardDescription>{plan.description}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-3xl font-semibold">
                        ${(plan.monthlyPriceCents / 100).toFixed(0)}
                        <span className="text-sm font-normal text-muted-foreground">
                          /mo
                        </span>
                      </p>
                      <ul className="space-y-1.5 text-xs text-muted-foreground">
                        <li className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                          {plan.limits.teamMembers} team members
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                          {plan.limits.leads.toLocaleString()} leads
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                          {plan.limits.emailAccounts} email accounts
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                          {plan.limits.monthlyEmails.toLocaleString()} emails/mo
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                          {plan.limits.verificationCredits.toLocaleString()}{' '}
                          verifications/mo
                        </li>
                      </ul>
                      <Button
                        className="w-full"
                        variant={isCurrent ? 'secondary' : 'primary'}
                        disabled={
                          isCurrent ||
                          !canManageBilling ||
                          (plan.id === 'free' && !data.subscription.id) ||
                          createCheckout.isPending ||
                          updateSubscription.isPending
                        }
                        onClick={() => void handleSelectPlan(plan.id)}
                      >
                        {isCurrent
                          ? 'Current plan'
                          : plan.id === 'free'
                            ? 'Downgrade to Free'
                            : 'Select plan'}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Invoice History</CardTitle>
                <CardDescription>
                  Verified billing invoices synchronized from your payment provider
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.invoices.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No invoices recorded for this workspace yet.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Invoice</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Issued</TableHead>
                        <TableHead className="text-right">Link</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.invoices.map((inv) => (
                        <TableRow key={inv.id}>
                          <TableCell className="font-mono text-xs">
                            {inv.providerInvoiceId}
                          </TableCell>
                          <TableCell>
                            ${(inv.amountCents / 100).toFixed(2)}{' '}
                            {inv.currency.toUpperCase()}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                inv.status === 'paid' ? 'success' : 'warning'
                              }
                            >
                              {inv.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(inv.issuedAt).toLocaleDateString()}
                          </TableCell>
                          <TableCell className="text-right">
                            {inv.hostedInvoiceUrl ? (
                              <a
                                href={inv.hostedInvoiceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                              >
                                View
                              </a>
                            ) : (
                              '—'
                            )}
                          </TableCell>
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
