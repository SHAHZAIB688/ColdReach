'use client';

import { AlertTriangle, HeartPulse, Mail, PlugZap } from 'lucide-react';
import { useMemo } from 'react';
import type { EmailProvider } from '@coldreach/shared';

import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  MetricCardSkeleton,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '@/components/ui';
import { AdminErrorBanner } from '@/features/admin/admin-ui';
import { useAdminEmailAccounts, useAdminSystemLogs } from '@/features/admin/use-admin';
import { emailAccountTone, formatDate, formatDateTime, formatNumber } from '@/features/admin/admin-utils';

const PROVIDERS: EmailProvider[] = ['GMAIL', 'MICROSOFT', 'SMTP'];

export default function AdminProvidersPage() {
  const accountsQuery = useAdminEmailAccounts();
  const logsQuery = useAdminSystemLogs();

  const accounts = accountsQuery.data ?? [];
  const failureLogs = useMemo(
    () => (logsQuery.data ?? []).filter((log) => log.kind === 'email-failure').slice(0, 20),
    [logsQuery.data],
  );

  const totals = useMemo(() => {
    const active = accounts.filter((account) => account.status === 'ACTIVE').length;
    const failing = accounts.filter((account) => account.status === 'ERROR').length;
    const disconnected = accounts.filter(
      (account) => account.status === 'DISCONNECTED',
    ).length;
    const paused = accounts.filter((account) => account.isPaused).length;
    return { total: accounts.length, active, failing, disconnected, paused };
  }, [accounts]);

  const providerRows = useMemo(
    () =>
      PROVIDERS.map((provider) => {
        const scoped = accounts.filter((account) => account.provider === provider);
        return {
          provider,
          total: scoped.length,
          active: scoped.filter((account) => account.status === 'ACTIVE').length,
          failing: scoped.filter((account) => account.status === 'ERROR').length,
          disconnected: scoped.filter((account) => account.status === 'DISCONNECTED')
            .length,
          paused: scoped.filter((account) => account.isPaused).length,
        };
      }),
    [accounts],
  );

  const failingAccounts = useMemo(
    () => accounts.filter((account) => account.status === 'ERROR' || account.lastErrorCode),
    [accounts],
  );

  const isLoading = accountsQuery.isLoading || logsQuery.isLoading;
  const isError = accountsQuery.isError || logsQuery.isError;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform"
        icon={<HeartPulse className="h-5 w-5" />}
        title="Email Provider Health"
        description="Operational view of sending integrations: connection status, failed checks, provider errors, and recent sending failures."
      />

      {isError ? (
        <AdminErrorBanner
          error={accountsQuery.error ?? logsQuery.error}
          fallback="Unable to load provider health."
        />
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <MetricCardSkeleton key={index} />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Configured accounts"
              value={formatNumber(totals.total)}
              hint="Across every workspace"
              tone="indigo"
              icon={<Mail className="h-4 w-4" />}
            />
            <StatCard
              label="Healthy connections"
              value={formatNumber(totals.active)}
              hint="Status active and sending"
              tone="emerald"
              icon={<PlugZap className="h-4 w-4" />}
            />
            <StatCard
              label="Erroring accounts"
              value={formatNumber(totals.failing)}
              hint="Require reconnection"
              tone="rose"
              icon={<AlertTriangle className="h-4 w-4" />}
            />
            <StatCard
              label="Paused / disconnected"
              value={`${formatNumber(totals.paused)} / ${formatNumber(totals.disconnected)}`}
              hint="Manually paused or revoked"
              tone="violet"
              icon={<HeartPulse className="h-4 w-4" />}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Health by provider</CardTitle>
              <p className="text-sm text-muted-foreground">
                Connection state grouped by integration type.
              </p>
            </CardHeader>
            <CardContent>
              <Table className="min-w-[640px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Provider</TableHead>
                    <TableHead>Accounts</TableHead>
                    <TableHead>Active</TableHead>
                    <TableHead>Errors</TableHead>
                    <TableHead>Disconnected</TableHead>
                    <TableHead>Paused</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {providerRows.map((row) => (
                    <TableRow key={row.provider}>
                      <TableCell>
                        <Badge>{row.provider}</Badge>
                      </TableCell>
                      <TableCell className="tabular-nums">{row.total}</TableCell>
                      <TableCell className="tabular-nums text-emerald-600">
                        {row.active}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        <span className={row.failing > 0 ? 'text-danger' : undefined}>
                          {row.failing}
                        </span>
                      </TableCell>
                      <TableCell className="tabular-nums">{row.disconnected}</TableCell>
                      <TableCell className="tabular-nums">{row.paused}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Accounts with provider errors</CardTitle>
              <p className="text-sm text-muted-foreground">
                Failed connection checks and provider-reported errors. Credentials are never shown.
              </p>
            </CardHeader>
            <CardContent>
              {failingAccounts.length === 0 ? (
                <EmptyState
                  className="border-none bg-transparent py-8 shadow-none"
                  icon={<PlugZap className="h-5 w-5" />}
                  title="All connections healthy"
                  description="No email account is currently reporting an error."
                />
              ) : (
                <Table className="min-w-[900px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Account</TableHead>
                      <TableHead>Workspace</TableHead>
                      <TableHead>Provider</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Last checked</TableHead>
                      <TableHead>Error</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {failingAccounts.map((account) => (
                      <TableRow key={account.id}>
                        <TableCell className="font-medium">{account.emailAddress}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {account.workspaceName}
                        </TableCell>
                        <TableCell>
                          <Badge>{account.provider}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={emailAccountTone(account.status)}>
                            {account.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(account.lastCheckedAt)}
                        </TableCell>
                        <TableCell className="max-w-[320px]">
                          {account.lastErrorCode ? (
                            <>
                              <Badge variant="danger">{account.lastErrorCode}</Badge>
                              {account.lastErrorMessage && (
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {account.lastErrorMessage}
                                </p>
                              )}
                            </>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              No error detail reported
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent sending failures</CardTitle>
              <p className="text-sm text-muted-foreground">
                Failed delivery jobs reported by the sending workers.
              </p>
            </CardHeader>
            <CardContent>
              {logsQuery.isLoading ? (
                <TableSkeleton rows={4} />
              ) : failureLogs.length === 0 ? (
                <EmptyState
                  className="border-none bg-transparent py-8 shadow-none"
                  title="No sending failures"
                  description="Failed sending jobs will be listed here when they occur."
                />
              ) : (
                <Table className="min-w-[860px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>When</TableHead>
                      <TableHead>Provider</TableHead>
                      <TableHead>Scope</TableHead>
                      <TableHead>Message</TableHead>
                      <TableHead>Workspace</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {failureLogs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {formatDateTime(log.occurredAt)}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {log.provider ?? '—'}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {log.scope}
                        </TableCell>
                        <TableCell className="max-w-[340px] text-sm">{log.message}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {log.workspaceName ?? 'Platform'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground">
            Rate-limit and quota events surface through the account error codes above (for example
            RATE_LIMITED or QUOTA_EXCEEDED). Per-tenant data is only shown in aggregate; SMTP
            passwords and OAuth tokens are never returned by administrative endpoints.
          </p>
        </>
      )}
    </div>
  );
}
