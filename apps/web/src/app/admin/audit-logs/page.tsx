'use client';

import { ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';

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
} from '@/components/ui';
import { AdminErrorBanner, useDebouncedValue } from '@/features/admin/admin-ui';
import { useAdminAuditLogs } from '@/features/admin/use-admin';
import { formatDateTime } from '@/features/admin/admin-utils';

function actionTone(action: string): 'default' | 'success' | 'warning' | 'danger' | 'info' {
  if (action.includes('suspend')) return 'danger';
  if (action.includes('reactivated')) return 'success';
  if (action.includes('login')) return 'info';
  if (action.includes('settings')) return 'warning';
  return 'default';
}

export default function AdminAuditLogsPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const { data: logs = [], isLoading, isError, error } = useAdminAuditLogs();

  const filtered = useMemo(() => {
    const needle = debouncedSearch.trim().toLowerCase();
    if (!needle) return logs;
    return logs.filter((log) =>
      [
        log.action,
        log.actorEmail ?? '',
        log.targetLabel ?? '',
        log.targetType,
        log.workspaceName ?? '',
        log.result,
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }, [logs, debouncedSearch]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        icon={<ShieldCheck className="h-5 w-5" />}
        title="Audit Logs"
        description="Every administrative action recorded with actor, action, target, and outcome. Credentials and private message content are never written to these logs."
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by actor, action, or target"
            aria-label="Search audit logs"
            className="w-full sm:max-w-xs"
          />
          <span className="text-xs text-muted-foreground sm:ml-auto">
            {isLoading ? 'Loading…' : `${filtered.length} entr${filtered.length === 1 ? 'y' : 'ies'}`}
          </span>
        </div>
      </Card>

      {isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load audit logs." />
      ) : isLoading ? (
        <TableSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" />}
          title="No audit entries"
          description="Administrative actions such as suspensions, plan changes, and setting updates will be logged here."
        />
      ) : (
        <Table className="min-w-[1020px]">
          <TableHeader>
            <TableRow>
              <TableHead>Timestamp</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>Workspace</TableHead>
              <TableHead>Result</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((log) => (
              <TableRow key={log.id}>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {formatDateTime(log.occurredAt)}
                </TableCell>
                <TableCell>
                  <p className="text-sm">{log.actorEmail ?? 'System'}</p>
                  {log.actorUserId && (
                    <p className="font-mono text-[10px] text-muted-foreground">
                      {log.actorUserId}
                    </p>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant={actionTone(log.action)}>
                    <span className="font-mono text-[11px]">{log.action}</span>
                  </Badge>
                </TableCell>
                <TableCell>
                  <p className="text-sm">{log.targetLabel ?? log.targetId ?? '—'}</p>
                  <p className="text-xs text-muted-foreground">{log.targetType}</p>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {log.workspaceName ?? 'Platform'}
                </TableCell>
                <TableCell>
                  <Badge variant={log.result === 'success' ? 'success' : 'warning'}>
                    {log.result}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
