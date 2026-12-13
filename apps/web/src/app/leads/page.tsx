'use client';

import {
  ArrowUpDown,
  Download,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import type {
  LeadItem,
  LeadSortField,
  LeadStatus,
  LeadVerificationStatus,
  SortOrder,
} from '@coldreach/shared';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '@/components/ui';
import { useSession } from '@/features/auth/use-auth';
import { CsvImportWizard } from '@/features/leads/csv-import-wizard';
import { leadApi } from '@/features/leads/lead-api';
import { LeadDetailPanel } from '@/features/leads/lead-detail-panel';
import { LeadFormDialog } from '@/features/leads/lead-form-dialog';
import {
  useAddLeadsToList,
  useBulkVerifyLeads,
  useLeadLists,
  useLeads,
  useVerificationUsage,
} from '@/features/leads/use-leads';
import { ApiError } from '@/lib/api-client';

const statusVariant: Record<LeadStatus, 'default' | 'info' | 'success' | 'danger' | 'warning'> = {
  NEW: 'default',
  CONTACTED: 'info',
  REPLIED: 'success',
  BOUNCED: 'danger',
  UNSUBSCRIBED: 'warning',
};

const verificationVariant: Record<
  LeadVerificationStatus,
  'default' | 'info' | 'success' | 'danger' | 'warning'
> = {
  UNVERIFIED: 'default',
  PENDING: 'info',
  VALID: 'success',
  INVALID: 'danger',
  RISKY: 'warning',
  UNKNOWN: 'default',
};

export default function LeadsPage() {
  const { data: session } = useSession();
  const activeWorkspace = session?.workspaces.find(
    (w) => w.id === session.activeWorkspaceId,
  );
  const workspaceId = activeWorkspace?.id ?? null;
  const canEdit =
    activeWorkspace?.role === 'OWNER' ||
    activeWorkspace?.role === 'ADMIN' ||
    activeWorkspace?.role === 'MEMBER';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<LeadStatus | ''>('');
  const [verificationStatus, setVerificationStatus] = useState<
    LeadVerificationStatus | ''
  >('');
  const [listId, setListId] = useState('');
  const [tag, setTag] = useState('');
  const [sortBy, setSortBy] = useState<LeadSortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkListId, setBulkListId] = useState('');
  const [detailLeadId, setDetailLeadId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadItem | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const queryParams = {
    page,
    pageSize: 25,
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
    ...(verificationStatus ? { verificationStatus } : {}),
    ...(listId ? { listId } : {}),
    ...(tag ? { tag } : {}),
    sortBy,
    sortOrder,
  };

  const { data: leadsPage, isLoading, isError, error } = useLeads(
    workspaceId,
    queryParams,
  );
  const { data: lists = [] } = useLeadLists(workspaceId);
  const { data: verificationUsage } = useVerificationUsage(workspaceId);
  const addLeadsToList = useAddLeadsToList(workspaceId);
  const bulkVerify = useBulkVerifyLeads(workspaceId);
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);

  const leads = leadsPage?.data ?? [];
  const meta = leadsPage?.meta;
  const activeDetailLead =
    leads.find((l) => l.id === detailLeadId) ?? null;

  const toggleSelectAll = () => {
    if (selectedIds.length === leads.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(leads.map((l) => l.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleBulkAddToList = async () => {
    if (!bulkListId || selectedIds.length === 0) return;
    await addLeadsToList.mutateAsync({ listId: bulkListId, leadIds: selectedIds });
    setSelectedIds([]);
    setBulkListId('');
  };

  const handleBulkVerify = async (reverify: boolean) => {
    if (selectedIds.length === 0) return;
    setVerifyFeedback(null);
    const res = await bulkVerify.mutateAsync({ leadIds: selectedIds, reverify });
    setVerifyFeedback(
      `Queued ${res.queuedCount} lead(s) for verification (${res.skippedCount} skipped).`,
    );
    setSelectedIds([]);
  };

  const handleExport = () => {
    if (!workspaceId) return;
    const url = leadApi.getExportUrl(workspaceId, queryParams);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Leads"
          description="Manage workspace prospects, tags, verification status, and CSV imports."
          actions={
            <>
              <Button
                variant="secondary"
                onClick={handleExport}
                disabled={!workspaceId}
              >
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
              {canEdit && (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => setImportOpen(true)}
                    disabled={!workspaceId}
                  >
                    <Upload className="h-4 w-4" />
                    Import CSV
                  </Button>
                  <Button
                    onClick={() => {
                      setEditingLead(null);
                      setFormOpen(true);
                    }}
                    disabled={!workspaceId}
                  >
                    <Plus className="h-4 w-4" />
                    Add lead
                  </Button>
                </>
              )}
            </>
          }
        />

        {/* Filter Toolbar */}
        <div className="grid gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, company..."
              className="pl-9"
            />
          </div>

          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as LeadStatus | '');
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="NEW">New</option>
            <option value="CONTACTED">Contacted</option>
            <option value="REPLIED">Replied</option>
            <option value="BOUNCED">Bounced</option>
            <option value="UNSUBSCRIBED">Unsubscribed</option>
          </Select>

          <Select
            value={verificationStatus}
            onChange={(e) => {
              setVerificationStatus(e.target.value as LeadVerificationStatus | '');
              setPage(1);
            }}
          >
            <option value="">All verification</option>
            <option value="UNVERIFIED">Unverified</option>
            <option value="PENDING">Pending</option>
            <option value="VALID">Valid</option>
            <option value="RISKY">Risky</option>
            <option value="INVALID">Invalid</option>
            <option value="UNKNOWN">Unknown</option>
          </Select>

          <Select
            value={listId}
            onChange={(e) => {
              setListId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All lists</option>
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>

          <div className="flex gap-2">
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as LeadSortField)}
            >
              <option value="createdAt">Newest</option>
              <option value="email">Email</option>
              <option value="companyName">Company</option>
              <option value="status">Status</option>
            </Select>
            <Button
              variant="secondary"
              size="md"
              aria-label="Toggle sort order"
              onClick={() =>
                setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))
              }
            >
              <ArrowUpDown className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {verificationUsage && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-medium text-foreground">
                Verified (30d): {verificationUsage.totalVerifiedLast30Days}
              </span>
              <Badge variant="success">
                Valid: {verificationUsage.countsByStatus.VALID}
              </Badge>
              <Badge variant="warning">
                Risky: {verificationUsage.countsByStatus.RISKY}
              </Badge>
              <Badge variant="danger">
                Invalid: {verificationUsage.countsByStatus.INVALID}
              </Badge>
              <Badge variant="info">
                Pending: {verificationUsage.countsByStatus.PENDING}
              </Badge>
            </div>
            <span className="text-muted-foreground">
              {verificationUsage.disclaimer}
            </span>
          </div>
        )}

        {verifyFeedback && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
            {verifyFeedback}
          </div>
        )}

        {/* Bulk List Assignment & Verification Bar */}
        {canEdit && selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-sm">
            <span className="font-medium">
              {selectedIds.length} lead(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void handleBulkVerify(false)}
                disabled={bulkVerify.isPending}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Verify selected
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void handleBulkVerify(true)}
                disabled={bulkVerify.isPending}
              >
                Re-verify selected
              </Button>
              {lists.length > 0 && (
                <>
                  <Select
                    value={bulkListId}
                    onChange={(e) => setBulkListId(e.target.value)}
                    className="w-48"
                  >
                    <option value="">Assign to list...</option>
                    {lists.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="sm"
                    onClick={() => void handleBulkAddToList()}
                    disabled={!bulkListId || addLeadsToList.isPending}
                  >
                    Add to list
                  </Button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Table / Loading / Error / Empty */}
        {isLoading ? (
          <TableSkeleton rows={6} />
        ) : isError ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-600 dark:text-red-400">
            {error instanceof ApiError ? error.message : 'Unable to load leads.'}
          </div>
        ) : leads.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No leads found"
            description={
              search || status || verificationStatus || listId || tag
                ? 'Try clearing your active filters to see all leads.'
                : 'Add your first lead manually or import a CSV file.'
            }
            action={
              search || status || verificationStatus || listId || tag ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setStatus('');
                    setVerificationStatus('');
                    setListId('');
                    setTag('');
                    setPage(1);
                  }}
                >
                  Clear filters
                </Button>
              ) : canEdit ? (
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => setImportOpen(true)}>
                    Import CSV
                  </Button>
                  <Button
                    onClick={() => {
                      setEditingLead(null);
                      setFormOpen(true);
                    }}
                  >
                    Add lead
                  </Button>
                </div>
              ) : undefined
            }
          />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <input
                      type="checkbox"
                      checked={
                        leads.length > 0 && selectedIds.length === leads.length
                      }
                      onChange={toggleSelectAll}
                      aria-label="Select all leads"
                    />
                  </TableHead>
                  <TableHead>Lead</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Verification</TableHead>
                  <TableHead>Tags</TableHead>
                  <TableHead>Lists</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => {
                  const fullName =
                    [lead.firstName, lead.lastName].filter(Boolean).join(' ') ||
                    '—';
                  return (
                    <TableRow
                      key={lead.id}
                      className="cursor-pointer"
                      onClick={() => setDetailLeadId(lead.id)}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(lead.id)}
                          onChange={() => toggleSelect(lead.id)}
                          aria-label={`Select ${lead.email}`}
                        />
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-foreground">{fullName}</p>
                        <p className="text-xs text-muted-foreground">
                          {lead.email}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p>{lead.companyName ?? '—'}</p>
                        <p className="text-xs text-muted-foreground">
                          {lead.jobTitle ?? ''}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusVariant[lead.status]}>
                          {lead.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={verificationVariant[lead.verificationStatus]}
                        >
                          {lead.verificationStatus}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {lead.tags.slice(0, 3).map((t) => (
                            <Badge key={t}>{t}</Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {lead.lists.slice(0, 2).map((l) => (
                            <Badge key={l.id} variant="info">
                              {l.name}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {meta && (
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>
                  Page {meta.page} of {meta.totalPages} ({meta.totalItems} leads)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page >= meta.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <LeadDetailPanel
        lead={activeDetailLead}
        workspaceId={workspaceId}
        lists={lists}
        canEdit={canEdit}
        onClose={() => setDetailLeadId(null)}
        onEdit={(lead) => {
          setEditingLead(lead);
          setFormOpen(true);
        }}
      />

      <LeadFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        workspaceId={workspaceId}
        lead={editingLead}
        lists={lists}
      />

      <CsvImportWizard
        open={importOpen}
        onClose={() => setImportOpen(false)}
        workspaceId={workspaceId}
        lists={lists}
      />
    </AppShell>
  );
}
