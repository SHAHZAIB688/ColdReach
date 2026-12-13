'use client';

import { ShieldCheck, UserCog } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { formatDate, workspaceRoleLabel } from '@/features/admin/admin-utils';
import { useSession } from '@/features/auth/use-auth';

export default function AdminProfilePage() {
  const router = useRouter();
  const { data: session } = useSession();
  const user = session?.user;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        icon={<UserCog className="h-5 w-5" />}
        title="Admin Profile"
        description="Your platform administrator identity and workspace memberships."
        actions={
          <Button variant="secondary" onClick={() => router.push('/settings/account')}>
            <UserCog className="h-4 w-4" />
            Account settings
          </Button>
        }
      />

      {user ? (
        <>
          <Card>
            <CardHeader className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>{user.name || 'ColdReach administrator'}</CardTitle>
                <p className="text-sm text-muted-foreground">{user.email}</p>
              </div>
              <Badge variant="info">
                <ShieldCheck className="h-3.5 w-3.5" />
                Platform administrator
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-3">
                <DetailRow
                  label="Email verified"
                  value={user.emailVerifiedAt ? formatDate(user.emailVerifiedAt) : 'Not verified'}
                />
                <DetailRow label="Member since" value={formatDate(user.createdAt)} />
                <DetailRow
                  label="Administrative access"
                  value={user.isPlatformAdmin ? 'Granted' : 'Not granted'}
                />
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Your administrator permission is re-validated against the database on every
                protected administrative request.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Workspace memberships</CardTitle>
              <p className="text-sm text-muted-foreground">
                Workspaces your account belongs to. Administrator access does not change these
                tenant-level roles.
              </p>
            </CardHeader>
            <CardContent>
              {(session?.workspaces ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  You do not belong to any workspace.
                </p>
              ) : (
                <Table className="min-w-[560px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Workspace</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Joined</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(session?.workspaces ?? []).map((workspace) => (
                      <TableRow key={workspace.id}>
                        <TableCell>
                          <p className="font-medium">{workspace.name}</p>
                          <p className="text-xs text-muted-foreground">{workspace.slug}</p>
                        </TableCell>
                        <TableCell>
                          <Badge>{workspaceRoleLabel(workspace.role)}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDate(workspace.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardContent>
            <p className="text-sm text-muted-foreground">Loading administrator profile…</p>
          </CardContent>
        </Card>
      )}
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
