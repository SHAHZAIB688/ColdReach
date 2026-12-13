'use client';

import { Building2, Building, Layers, UserCheck, UserX } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  AdminWorkspaceDetail,
  AdminWorkspaceListFilters,
  PlanId,
} from '@coldreach/shared';

import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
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
  useToast,
} from '@/components/ui';
import { AdminErrorBanner, ConfirmDialog, useDebouncedValue } from '@/features/admin/admin-ui';
import {
  useAdminWorkspaceDetail,
  useAdminWorkspaces,
  useUpdateAdminWorkspace,
} from '@/features/admin/use-admin';
import {
  formatDate,
  formatNumber,
  planLabel,
  planTone,
  subscriptionTone,
  workspaceRoleLabel,
} from '@/features/admin/admin-utils';

const PLAN_OPTIONS: PlanId[] = ['free', 'starter', 'pro', 'business'];

interface PendingAction {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'primary';
  run: () => void;
}

export default function AdminWorkspacesPage() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState<'' | 'active' | 'suspended'>('');
  const [planFilter, setPlanFilter] = useState<'' | PlanId>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const filters = useMemo<AdminWorkspaceListFilters>(
    () => ({
      search: debouncedSearch || undefined,
      status: status || undefined,
      planId: planFilter || undefined,
    }),
    [debouncedSearch, status, planFilter],
  );

  const { data: workspaces = [], isLoading, isError, error } = useAdminWorkspaces(filters);
  const { data: detail, isLoading: detailLoading } = useAdminWorkspaceDetail(selectedId);
  const updateWorkspace = useUpdateAdminWorkspace();

  const runUpdate = (
    workspaceId: string,
    input: { isSuspended?: boolean; planId?: PlanId },
    successMessage: string,
  ) => {
    updateWorkspace.mutate(
      { workspaceId, input },
      {
        onSuccess: () => {
          toast(successMessage, 'success');
          setSelectedId(null);
        },
        onError: (mutationError) => {
          toast(
            mutationError instanceof Error ? mutationError.message : 'Action failed.',
            'danger',
          );
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Management"
        icon={<Building2 className="h-5 w-5" />}
        title="Workspaces"
        description="Every workspace on the platform with owner, membership, plan, and lifecycle status."
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, slug, or owner"
            aria-label="Search workspaces"
            className="w-full sm:max-w-xs"
          />
          <Select
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as '' | 'active' | 'suspended')
            }
            aria-label="Filter by status"
            className="sm:w-40"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
          <Select
            value={planFilter}
            onChange={(event) => setPlanFilter(event.target.value as '' | PlanId)}
            aria-label="Filter by plan"
            className="sm:w-40"
          >
            <option value="">All plans</option>
            {PLAN_OPTIONS.map((planId) => (
              <option key={planId} value={planId}>
                {planLabel(planId)}
              </option>
            ))}
          </Select>
          <span className="text-xs text-muted-foreground sm:ml-auto">
            {isLoading
              ? 'Loading…'
              : `${workspaces.length} workspace${workspaces.length === 1 ? '' : 's'}`}
          </span>
        </div>
      </Card>

      {isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load workspaces." />
      ) : isLoading ? (
        <TableSkeleton rows={6} />
      ) : workspaces.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No workspaces found"
          description="Workspaces created on the platform will appear here."
        />
      ) : (
        <Table className="min-w-[980px]">
          <TableHeader>
            <TableRow>
              <TableHead>Workspace</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Members</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Subscription</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {workspaces.map((workspace) => (
              <TableRow key={workspace.id}>
                <TableCell>
                  <p className="font-medium">{workspace.name}</p>
                  <p className="text-xs text-muted-foreground">{workspace.slug}</p>
                </TableCell>
                <TableCell>
                  <p className="text-sm">{workspace.ownerName ?? '—'}</p>
                  <p className="text-xs text-muted-foreground">
                    {workspace.ownerEmail ?? 'No owner'}
                  </p>
                </TableCell>
                <TableCell className="tabular-nums">{workspace.memberCount}</TableCell>
                <TableCell>
                  <Badge variant={planTone(workspace.planId)}>{planLabel(workspace.planId)}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={subscriptionTone(workspace.subscriptionStatus)}>
                    {workspace.subscriptionStatus}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={workspace.isSuspended ? 'danger' : 'success'}>
                    {workspace.isSuspended ? 'Suspended' : 'Active'}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {formatDate(workspace.createdAt)}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setSelectedId(workspace.id)}
                  >
                    Details
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog
        open={selectedId !== null}
        onClose={() => setSelectedId(null)}
        title="Workspace details"
        description="Membership, plan, and operational counts for this workspace."
        className="max-w-2xl"
      >
        {detailLoading || !detail ? (
          <div className="py-6 text-sm text-muted-foreground">Loading workspace details…</div>
        ) : (
          <WorkspaceDetailBody
            workspace={detail}
            pending={updateWorkspace.isPending}
            onChangePlan={(planId) =>
              setPendingAction({
                title: 'Change subscription plan',
                description: `Set ${detail.name} to the ${planLabel(planId)} plan. The workspace owner is charged according to the platform billing provider.`,
                confirmLabel: 'Change plan',
                tone: 'primary',
                run: () =>
                  runUpdate(
                    detail.id,
                    { planId },
                    `Plan changed to ${planLabel(planId)}.`,
                  ),
              })
            }
            onToggleSuspension={() =>
              setPendingAction({
                title: detail.isSuspended ? 'Reactivate workspace' : 'Suspend workspace',
                description: detail.isSuspended
                  ? `Members of ${detail.name} will regain access to all workspace features.`
                  : `Suspending blocks every member of ${detail.name} from accessing the workspace.`,
                confirmLabel: detail.isSuspended ? 'Reactivate' : 'Suspend',
                tone: detail.isSuspended ? 'primary' : 'danger',
                run: () =>
                  runUpdate(
                    detail.id,
                    { isSuspended: !detail.isSuspended },
                    detail.isSuspended ? 'Workspace reactivated.' : 'Workspace suspended.',
                  ),
              })
            }
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={pendingAction !== null}
        onClose={() => setPendingAction(null)}
        title={pendingAction?.title ?? ''}
        description={pendingAction?.description ?? ''}
        confirmLabel={pendingAction?.confirmLabel ?? 'Confirm'}
        tone={pendingAction?.tone ?? 'danger'}
        pending={updateWorkspace.isPending}
        onConfirm={() => {
          pendingAction?.run();
          setPendingAction(null);
        }}
      />
    </div>
  );
}

function WorkspaceDetailBody({
  workspace,
  pending,
  onChangePlan,
  onToggleSuspension,
}: {
  workspace: AdminWorkspaceDetail;
  pending: boolean;
  onChangePlan: (planId: PlanId) => void;
  onToggleSuspension: () => void;
}) {
  const [planDraft, setPlanDraft] = useState<PlanId>(workspace.planId);

  useEffect(() => {
    setPlanDraft(workspace.planId);
  }, [workspace.id, workspace.planId]);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <DetailRow label="Slug" value={workspace.slug} />
        <DetailRow label="Owner" value={workspace.ownerEmail ?? 'No owner'} />
        <DetailRow label="Members" value={formatNumber(workspace.memberCount)} />
        <DetailRow label="Leads" value={formatNumber(workspace.leadCount)} />
        <DetailRow label="Campaigns" value={formatNumber(workspace.campaignCount)} />
        <DetailRow label="Email accounts" value={formatNumber(workspace.emailAccountCount)} />
        <DetailRow label="Plan" value={planLabel(workspace.planId)} />
        <DetailRow label="Subscription" value={workspace.subscriptionStatus} />
        <DetailRow label="Created" value={formatDate(workspace.createdAt)} />
        <DetailRow label="Status" value={workspace.isSuspended ? 'Suspended' : 'Active'} />
      </div>

      <Card className="p-4">
        <CardHeader className="mb-3">
          <CardTitle className="text-sm">Members</CardTitle>
        </CardHeader>
        <CardContent>
          {workspace.members.length === 0 ? (
            <p className="text-sm text-muted-foreground">No members in this workspace.</p>
          ) : (
            <Table className="min-w-[480px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {workspace.members.map((member) => (
                  <TableRow key={member.userId}>
                    <TableCell>
                      <p className="font-medium">{member.name ?? member.email}</p>
                      <p className="text-xs text-muted-foreground">{member.email}</p>
                    </TableCell>
                    <TableCell>
                      <Badge>{workspaceRoleLabel(member.role)}</Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(member.joinedAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="p-4">
        <CardHeader className="mb-3">
          <CardTitle className="text-sm">Administrative actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex-1 space-y-1.5 text-sm">
              <span className="font-medium text-foreground">Subscription plan</span>
              <Select
                value={planDraft}
                onChange={(event) => setPlanDraft(event.target.value as PlanId)}
                aria-label="Select plan"
              >
                {PLAN_OPTIONS.map((planId) => (
                  <option key={planId} value={planId}>
                    {planLabel(planId)}
                  </option>
                ))}
              </Select>
            </label>
            <Button
              variant="secondary"
              disabled={pending || planDraft === workspace.planId}
              onClick={() => onChangePlan(planDraft)}
            >
              <Layers className="h-4 w-4" />
              Save plan
            </Button>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <Button
              variant={workspace.isSuspended ? 'primary' : 'danger'}
              disabled={pending}
              onClick={onToggleSuspension}
            >
              {workspace.isSuspended ? (
                <>
                  <UserCheck className="h-4 w-4" />
                  Reactivate workspace
                </>
              ) : (
                <>
                  <UserX className="h-4 w-4" />
                  Suspend workspace
                </>
              )}
            </Button>
          </div>
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <Building className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
            Plan and status changes are recorded in the administrative audit log.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface-muted/50 px-3 py-2.5">
      <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-0.5 truncate text-sm text-foreground">{value}</p>
    </div>
  );
}
