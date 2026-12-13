'use client';

import { ScrollText } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AdminSystemLogItem, AdminSystemLogKind } from '@coldreach/shared';

import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Card,
  EmptyState,
  SearchInput,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { AdminErrorBanner, useDebouncedValue } from '@/features/admin/admin-ui';
import { useAdminSystemLogs } from '@/features/admin/use-admin';
import { formatDateTime } from '@/features/admin/admin-utils';

type KindFilter = 'all' | AdminSystemLogKind;

export default function AdminSystemLogsPage() {
  const [kind, setKind] = useState<KindFilter>('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const { data: logs = [], isLoading, isError, error } = useAdminSystemLogs();

  const filtered = useMemo(() => {
    const needle = debouncedSearch.trim().toLowerCase();
    return logs.filter((log) => {
      if (kind !== 'all' && log.kind !== kind) return false;
      if (!needle) return true;
      return [log.message, log.scope, log.provider ?? '', log.workspaceName ?? '']
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [logs, kind, debouncedSearch]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform"
        icon={<ScrollText className="h-5 w-5" />}
        title="System Logs"
        description="Platform-level operational events from billing webhooks and failed sending jobs. Message bodies and credentials are never logged."
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Tabs
            value={kind}
            onValueChange={(value) => setKind(value as KindFilter)}
            defaultValue="all"
            className="w-full sm:w-auto"
          >
            <TabsList>
              <TabsTrigger value="all">All events</TabsTrigger>
              <TabsTrigger value="billing-webhook">Billing webhooks</TabsTrigger>
              <TabsTrigger value="email-failure">Email failures</TabsTrigger>
            </TabsList>
          </Tabs>
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search log messages"
            aria-label="Search system logs"
            className="w-full sm:ml-auto sm:max-w-xs"
          />
        </div>
      </Card>

      {isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load system logs." />
      ) : isLoading ? (
        <TableSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ScrollText className="h-5 w-5" />}
          title="No system events"
          description="Billing webhook activity and failed sending jobs will appear here as they occur."
        />
      ) : (
        <Table className="min-w-[980px]">
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Kind</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Scope</TableHead>
              <TableHead>Message</TableHead>
              <TableHead>Workspace</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((log: AdminSystemLogItem) => (
              <TableRow key={`${log.kind}-${log.id}`}>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {formatDateTime(log.occurredAt)}
                </TableCell>
                <TableCell>
                  <Badge variant={log.kind === 'email-failure' ? 'danger' : 'info'}>
                    {log.kind === 'email-failure' ? 'Email failure' : 'Billing webhook'}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">{log.provider ?? '—'}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {log.scope}
                </TableCell>
                <TableCell className="max-w-[360px] text-sm">{log.message}</TableCell>
                <TableCell className="text-muted-foreground">
                  {log.workspaceName ?? 'Platform'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
