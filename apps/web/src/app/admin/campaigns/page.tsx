'use client';

import { Megaphone } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AdminCampaignListFilters, CampaignStatus } from '@coldreach/shared';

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
import { useAdminCampaigns } from '@/features/admin/use-admin';
import {
  campaignTone,
  formatDate,
  formatNumber,
} from '@/features/admin/admin-utils';

const STATUS_OPTIONS: CampaignStatus[] = [
  'DRAFT',
  'SCHEDULED',
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
  'ARCHIVED',
];

export default function AdminCampaignsPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState<'' | CampaignStatus>('');

  const filters = useMemo<AdminCampaignListFilters>(
    () => ({
      search: debouncedSearch || undefined,
      status: status || undefined,
    }),
    [debouncedSearch, status],
  );

  const { data: campaigns = [], isLoading, isError, error } = useAdminCampaigns(filters);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Management"
        icon={<Megaphone className="h-5 w-5" />}
        title="Campaigns"
        description="Platform-wide campaign metadata and operational sending status. Message bodies and recipient content are not exposed here."
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by campaign, workspace, or owner"
            aria-label="Search campaigns"
            className="w-full sm:max-w-xs"
          />
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value as '' | CampaignStatus)}
            aria-label="Filter by campaign status"
            className="sm:w-44"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
          <span className="text-xs text-muted-foreground sm:ml-auto">
            {isLoading
              ? 'Loading…'
              : `${campaigns.length} campaign${campaigns.length === 1 ? '' : 's'}`}
          </span>
        </div>
      </Card>

      {isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load campaigns." />
      ) : isLoading ? (
        <TableSkeleton rows={6} />
      ) : campaigns.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-5 w-5" />}
          title="No campaigns found"
          description="Campaigns created across every workspace will appear here."
        />
      ) : (
        <Table className="min-w-[1080px]">
          <TableHeader>
            <TableRow>
              <TableHead>Campaign</TableHead>
              <TableHead>Workspace</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Sending account</TableHead>
              <TableHead>Lead list</TableHead>
              <TableHead>Leads</TableHead>
              <TableHead>Sent</TableHead>
              <TableHead>Failed</TableHead>
              <TableHead>Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {campaigns.map((campaign) => (
              <TableRow key={campaign.id}>
                <TableCell className="font-medium">{campaign.name}</TableCell>
                <TableCell className="text-muted-foreground">
                  {campaign.workspaceName}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {campaign.ownerEmail ?? '—'}
                </TableCell>
                <TableCell>
                  <Badge variant={campaignTone(campaign.status)}>{campaign.status}</Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {campaign.emailAccountAddress ?? '—'}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {campaign.leadListName ?? '—'}
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatNumber(campaign.enrolledLeads)}
                </TableCell>
                <TableCell className="tabular-nums">{formatNumber(campaign.sentCount)}</TableCell>
                <TableCell className="tabular-nums">
                  <span className={campaign.failedCount > 0 ? 'text-danger' : undefined}>
                    {formatNumber(campaign.failedCount)}
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {formatDate(campaign.createdAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
