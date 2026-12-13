'use client';

import {
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AdminUserDetail, AdminUserListFilters } from '@coldreach/shared';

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
import { useAdminUserDetail, useAdminUsers, useUpdateAdminUser } from '@/features/admin/use-admin';
import { formatDate, formatDateTime, workspaceRoleLabel } from '@/features/admin/admin-utils';
import { useSession } from '@/features/auth/use-auth';

interface PendingAction {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'primary';
  run: () => void;
}

export default function AdminUsersPage() {
  const { data: session } = useSession();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [role, setRole] = useState<'' | 'admin' | 'user'>('');
  const [status, setStatus] = useState<'' | 'active' | 'suspended'>('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const filters = useMemo<AdminUserListFilters>(
    () => ({
      search: debouncedSearch || undefined,
      role: role || undefined,
      status: status || undefined,
    }),
    [debouncedSearch, role, status],
  );

  const { data: users = [], isLoading, isError, error } = useAdminUsers(filters);
  const { data: detail, isLoading: detailLoading } = useAdminUserDetail(selectedUserId);
  const updateUser = useUpdateAdminUser();

  const currentUserId = session?.user.id ?? null;

  const runUpdate = (
    userId: string,
    input: { isSuspended?: boolean; isPlatformAdmin?: boolean },
    successMessage: string,
  ) => {
    updateUser.mutate(
      { userId, input },
      {
        onSuccess: () => {
          toast(successMessage, 'success');
          setSelectedUserId(null);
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

  const confirmPendingAction = () => {
    if (!pendingAction) return;
    pendingAction.run();
    setPendingAction(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Management"
        icon={<Users className="h-5 w-5" />}
        title="Users"
        description="Every registered account on the platform, with roles, workspace associations, and subscription access."
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email"
            aria-label="Search users"
            className="w-full sm:max-w-xs"
          />
          <Select
            value={role}
            onChange={(event) => setRole(event.target.value as '' | 'admin' | 'user')}
            aria-label="Filter by role"
            className="sm:w-44"
          >
            <option value="">All roles</option>
            <option value="admin">Platform admins</option>
            <option value="user">Regular users</option>
          </Select>
          <Select
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as '' | 'active' | 'suspended')
            }
            aria-label="Filter by account status"
            className="sm:w-44"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
          <span className="text-xs text-muted-foreground sm:ml-auto">
            {isLoading ? 'Loading…' : `${users.length} user${users.length === 1 ? '' : 's'}`}
          </span>
        </div>
      </Card>

      {isError ? (
        <AdminErrorBanner error={error} fallback="Unable to load users." />
      ) : isLoading ? (
        <TableSkeleton rows={6} />
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No users found"
          description="Registered platform users will appear here. Adjust your filters to widen the search."
        />
      ) : (
        <Table className="min-w-[860px]">
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Workspaces</TableHead>
              <TableHead>Registered</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => (
              <TableRow key={user.id}>
                <TableCell>
                  <p className="font-medium">{user.name || user.email}</p>
                  <p className="text-xs text-muted-foreground">{user.email}</p>
                </TableCell>
                <TableCell>
                  <Badge variant={user.isPlatformAdmin ? 'info' : 'default'}>
                    {user.isPlatformAdmin ? 'Platform admin' : 'User'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={user.isSuspended ? 'danger' : 'success'}>
                      {user.isSuspended ? 'Suspended' : 'Active'}
                    </Badge>
                    {!user.emailVerifiedAt && <Badge variant="warning">Unverified</Badge>}
                  </div>
                </TableCell>
                <TableCell className="tabular-nums">{user.workspaceCount}</TableCell>
                <TableCell className="text-muted-foreground">
                  {formatDate(user.createdAt)}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setSelectedUserId(user.id)}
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
        open={selectedUserId !== null}
        onClose={() => setSelectedUserId(null)}
        title="User details"
        description="Account, activity, and workspace association. Passwords and credentials are never exposed."
        className="max-w-2xl"
      >
        {detailLoading || !detail ? (
          <div className="py-6 text-sm text-muted-foreground">Loading user details…</div>
        ) : (
          <UserDetailBody
            user={detail}
            isSelf={detail.id === currentUserId}
            pending={updateUser.isPending}
            onSuspend={() =>
              setPendingAction({
                title: detail.isSuspended ? 'Reactivate account' : 'Suspend account',
                description: detail.isSuspended
                  ? `Reactivating restores sign-in access for ${detail.email}.`
                  : `Suspending immediately blocks sign-in and closes active sessions for ${detail.email}.`,
                confirmLabel: detail.isSuspended ? 'Reactivate' : 'Suspend',
                tone: detail.isSuspended ? 'primary' : 'danger',
                run: () =>
                  runUpdate(
                    detail.id,
                    { isSuspended: !detail.isSuspended },
                    detail.isSuspended ? 'Account reactivated.' : 'Account suspended.',
                  ),
              })
            }
            onToggleAdmin={() =>
              setPendingAction({
                title: detail.isPlatformAdmin
                  ? 'Revoke platform admin access'
                  : 'Grant platform admin access',
                description: detail.isPlatformAdmin
                  ? `${detail.email} will immediately lose access to every administrative endpoint.`
                  : `${detail.email} will gain full access to every administrative endpoint and view platform-wide data.`,
                confirmLabel: detail.isPlatformAdmin ? 'Revoke access' : 'Grant access',
                tone: detail.isPlatformAdmin ? 'danger' : 'primary',
                run: () =>
                  runUpdate(
                    detail.id,
                    { isPlatformAdmin: !detail.isPlatformAdmin },
                    detail.isPlatformAdmin
                      ? 'Platform admin access revoked.'
                      : 'Platform admin access granted.',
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
        pending={updateUser.isPending}
        onConfirm={confirmPendingAction}
      />
    </div>
  );
}

function UserDetailBody({
  user,
  isSelf,
  pending,
  onSuspend,
  onToggleAdmin,
}: {
  user: AdminUserDetail;
  isSelf: boolean;
  pending: boolean;
  onSuspend: () => void;
  onToggleAdmin: () => void;
}) {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <DetailRow label="Email" value={user.email} />
        <DetailRow label="Name" value={user.name ?? '—'} />
        <DetailRow
          label="Email verified"
          value={user.emailVerifiedAt ? formatDate(user.emailVerifiedAt) : 'Not verified'}
        />
        <DetailRow label="Registered" value={formatDate(user.createdAt)} />
        <DetailRow label="Role" value={user.isPlatformAdmin ? 'Platform admin' : 'User'} />
        <DetailRow label="Status" value={user.isSuspended ? 'Suspended' : 'Active'} />
        <DetailRow label="Active sessions" value={String(user.activeSessions)} />
        <DetailRow
          label="Last session"
          value={user.lastSessionAt ? formatDateTime(user.lastSessionAt) : 'No sessions recorded'}
        />
      </div>

      <Card className="p-4">
        <CardHeader className="mb-3">
          <CardTitle className="text-sm">Workspace association</CardTitle>
        </CardHeader>
        <CardContent>
          {user.memberships.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              This user does not belong to any workspace.
            </p>
          ) : (
            <Table className="min-w-[420px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Workspace</TableHead>
                  <TableHead>Role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {user.memberships.map((membership) => (
                  <TableRow key={membership.workspaceId}>
                    <TableCell className="font-medium">{membership.workspaceName}</TableCell>
                    <TableCell>
                      <Badge>{workspaceRoleLabel(membership.role)}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Subscription status is tracked per workspace — see the Workspaces page for plan and
            billing state.
          </p>
        </CardContent>
      </Card>

      {isSelf ? (
        <p className="rounded-xl border border-border bg-surface-muted/60 px-3 py-2.5 text-xs text-muted-foreground">
          You cannot suspend your own account or revoke your own platform admin access. The server
          rejects these requests.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            variant={user.isSuspended ? 'primary' : 'danger'}
            onClick={onSuspend}
            disabled={pending}
          >
            {user.isSuspended ? (
              <>
                <UserCheck className="h-4 w-4" />
                Reactivate account
              </>
            ) : (
              <>
                <UserX className="h-4 w-4" />
                Suspend account
              </>
            )}
          </Button>
          <Button variant="secondary" onClick={onToggleAdmin} disabled={pending}>
            {user.isPlatformAdmin ? (
              <>
                <ShieldX className="h-4 w-4" />
                Revoke platform admin
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                Grant platform admin
              </>
            )}
          </Button>
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
        All account status and role changes are written to the administrative audit log.
      </p>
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
