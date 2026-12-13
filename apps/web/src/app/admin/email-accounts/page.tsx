'use client';

import { Mail } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  AdminEmailAccountListFilters,
  EmailAccountStatus,
  EmailProvider,
} from '@coldreach/shared';

import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Card,
  EmptyState,
  SearchInput,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '@/components/ui';
import { AdminErrorBanner, useDebouncedValue } from '@/features/admin/admin-ui';
import { useAdminEmailAccounts } from '@/features/admin/use-admin';
import { emailAccountTone, formatDate, formatNumber } from '@/features/admin/admin-utils';

const PROVIDERS: EmailProvider[] = ['GMAIL', 'MICROSOFT', 'SMTP'];
const STATUSES: EmailAccountStatus[] = ['PENDING', 'ACTIVE', 'DISCONNECTED', 'ERROR'];

export default function AdminEmailAccountsPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [provider, setProvider] = useState<'' | EmailProvider>('');
  const [status, setStatus] = useState<'' | EmailAccountStatus>('');

  const filters = useMemo<AdminEmailAccountListFilters>(
    () => ({
      search: debouncedSearch || undefined,
      provider: provider || undefined,
      status: status || undefined,
    }),
    [debouncedSearch, provider, status],
  );

  const { data: accounts = [], isLoading, isError, error } = useAdminEmailAccounts(filters);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Management"
        icon={<Mail className="h-5 w-5" />}
        title="Email Accounts"
        description="Sending accounts configured across every workspace. Credentials, tokens, and SMTP passwords are never exposed."
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by address or workspace"
            aria-label="Search email accounts"
            className="w-full sm:max-w-xs"
          />
          <Select
            value={provider}
            onChange={(event) => setProvider(event.target.value as '' | EmailProvider)}
            aria-label="Filter by provider"
            className="sm:w-40"
          >
            <option value="">All providers</option>
            {PROVIDERS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value as '' | EmailAccountStatus)}
            aria-label="Filter by status"
            className="sm:w-40"
          >
            <option value="">All statuses</option>
            {STATUSES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
          <span className="text-xs text-muted-foreground sm:ml-auto">
            {isLoading ? 'Loading…' : `${accounts.length} account${accounts.length === 1 ? '' : 's'}`}
          </span>
        </div>
      </Card>

      {isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load email accounts." />
      ) : isLoading ? (
        <TableSkeleton rows={6} />
      ) : accounts.length === 0 ? (
        <EmptyState
          icon={<Mail className="h-5 w-5" />}
          title="No email accounts found"
          description="Sending accounts connected by workspaces will appear here."
        />
      ) : (
        <Table className="min-w-[1180px]">
          <TableHeader>
            <TableRow>
              <TableHead>Account</TableHead>
              <TableHead>Workspace</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Paused</TableHead>
              <TableHead>Last checked</TableHead>
              <TableHead>Daily / hourly limits</TableHead>
              <TableHead>Campaigns</TableHead>
              <TableHead>Last error</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.map((account) => (
              <TableRow key={account.id}>
                <TableCell>
                  <p className="font-medium">{account.emailAddress}</p>
                  <p className="text-xs text-muted-foreground">
                    {account.displayName ?? 'No display name'}
                  </p>
                </TableCell>
                <TableCell className="text-muted-foreground">{account.workspaceName}</TableCell>
                <TableCell>
                  <Badge>{account.provider}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={emailAccountTone(account.status)}>{account.status}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={account.isPaused ? 'warning' : 'default'}>
                    {account.isPaused ? 'Paused' : 'Running'}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {formatDate(account.lastCheckedAt)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatNumber(account.dailySendLimit)} / {formatNumber(account.hourlySendLimit)}
                </TableCell>
                <TableCell className="tabular-nums">{account.campaignCount}</TableCell>
                <TableCell className="max-w-[260px]">
                  {account.lastErrorCode ? (
                    <div>
                      <Badge variant="danger">{account.lastErrorCode}</Badge>
                      {account.lastErrorMessage && (
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {account.lastErrorMessage}
                        </p>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">No recent errors</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
