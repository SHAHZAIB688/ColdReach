'use client';

import {
  BadgeCheck,
  Building2,
  Send,
  ShieldAlert,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import type { PlanId } from '@coldreach/shared';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Select,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import {
  useAdminAuditLogs,
  useAdminStats,
  useAdminUsers,
  useAdminWorkspaces,
  useUpdateAdminUser,
  useUpdateAdminWorkspace,
} from '@/features/admin/use-admin';
import { useSession } from '@/features/auth/use-auth';

export default function AdminDashboardPage() {
  const { data: session } = useSession();
  const isPlatformAdmin = Boolean(session?.user.isPlatformAdmin);
  const [tab, setTab] = useState('users');

  const { data: stats, isLoading: statsLoading } = useAdminStats(isPlatformAdmin);
  const { data: users = [], isLoading: usersLoading } = useAdminUsers(
    isPlatformAdmin,
  );
  const { data: workspaces = [], isLoading: workspacesLoading } =
    useAdminWorkspaces(isPlatformAdmin);
  const { data: auditLogs = [], isLoading: logsLoading } = useAdminAuditLogs(
    isPlatformAdmin,
  );

  const updateUser = useUpdateAdminUser();
  const updateWorkspace = useUpdateAdminWorkspace();

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Platform Administration"
          description="Monitor platform usage, manage users, workspaces, subscriptions, and audit logs."
          icon={<ShieldCheck className="h-5 w-5" />}
        />

        {!isPlatformAdmin ? (
          <EmptyState
            icon={<ShieldAlert className="h-5 w-5 text-red-500" />}
            title="Administrator access required"
            description="Your account does not have platform administrator permissions."
          />
        ) : (
          <>
            {stats && !statsLoading && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <StatCard
                  label="Users"
                  value={String(stats.totalUsers)}
                  hint={`Suspended: ${stats.suspendedUsers}`}
                  icon={<Users className="h-4 w-4" />}
                  tone="indigo"
                />
                <StatCard
                  label="Workspaces"
                  value={String(stats.totalWorkspaces)}
                  hint={`Suspended: ${stats.suspendedWorkspaces}`}
                  icon={<Building2 className="h-4 w-4" />}
                  tone="violet"
                />
                <StatCard
                  label="Total Leads"
                  value={stats.totalLeads.toLocaleString()}
                  icon={<Target className="h-4 w-4" />}
                  tone="cyan"
                />
                <StatCard
                  label="Emails Sent (30d)"
                  value={stats.emailsSent30d.toLocaleString()}
                  icon={<Send className="h-4 w-4" />}
                  tone="emerald"
                />
                <StatCard
                  label="Verifications (30d)"
                  value={stats.verifications30d.toLocaleString()}
                  icon={<BadgeCheck className="h-4 w-4" />}
                  tone="indigo"
                />
              </div>
            )}

            <Tabs value={tab} onValueChange={setTab} defaultValue="users">
              <TabsList>
                <TabsTrigger value="users">Users</TabsTrigger>
                <TabsTrigger value="workspaces">
                  Workspaces & Subscriptions
                </TabsTrigger>
                <TabsTrigger value="audit">Audit Logs</TabsTrigger>
              </TabsList>

              <TabsContent value="users">
                {usersLoading ? (
                  <TableSkeleton rows={5} />
                ) : users.length === 0 ? (
                  <EmptyState
                    icon={<Users className="h-5 w-5" />}
                    title="No users found"
                    description="Registered platform users will appear here."
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>User</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Workspaces</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell>
                            <p className="font-medium">{u.name || u.email}</p>
                            <p className="text-xs text-muted-foreground">
                              {u.email}
                            </p>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={u.isPlatformAdmin ? 'info' : 'default'}
                            >
                              {u.isPlatformAdmin ? 'Platform Admin' : 'User'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={u.isSuspended ? 'danger' : 'success'}
                            >
                              {u.isSuspended ? 'Suspended' : 'Active'}
                            </Badge>
                          </TableCell>
                          <TableCell>{u.workspaceCount}</TableCell>
                          <TableCell className="text-right">
                            {u.id !== session?.user.id && (
                              <Button
                                size="sm"
                                variant={u.isSuspended ? 'secondary' : 'danger'}
                                onClick={() =>
                                  void updateUser.mutateAsync({
                                    userId: u.id,
                                    input: { isSuspended: !u.isSuspended },
                                  })
                                }
                              >
                                {u.isSuspended ? 'Unsuspend' : 'Suspend'}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </TabsContent>

              <TabsContent value="workspaces">
                {workspacesLoading ? (
                  <TableSkeleton rows={5} />
                ) : workspaces.length === 0 ? (
                  <EmptyState
                    icon={<Building2 className="h-5 w-5" />}
                    title="No workspaces found"
                    description="Workspaces created on the platform will appear here."
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Workspace</TableHead>
                        <TableHead>Plan</TableHead>
                        <TableHead>Sub Status</TableHead>
                        <TableHead>Members / Leads</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {workspaces.map((ws) => (
                        <TableRow key={ws.id}>
                          <TableCell>
                            <p className="font-medium">{ws.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {ws.slug}
                            </p>
                          </TableCell>
                          <TableCell>
                            <Select
                              value={ws.planId}
                              onChange={(e) =>
                                void updateWorkspace.mutateAsync({
                                  workspaceId: ws.id,
                                  input: { planId: e.target.value as PlanId },
                                })
                              }
                              className="w-32"
                            >
                              <option value="free">Free</option>
                              <option value="starter">Starter</option>
                              <option value="pro">Pro</option>
                              <option value="business">Business</option>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Badge>{ws.subscriptionStatus}</Badge>
                          </TableCell>
                          <TableCell>
                            {ws.memberCount} / {ws.leadCount}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant={ws.isSuspended ? 'secondary' : 'danger'}
                              onClick={() =>
                                void updateWorkspace.mutateAsync({
                                  workspaceId: ws.id,
                                  input: { isSuspended: !ws.isSuspended },
                                })
                              }
                            >
                              {ws.isSuspended ? 'Unsuspend' : 'Suspend'}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </TabsContent>

              <TabsContent value="audit">
                <Card>
                  <CardHeader>
                    <CardTitle>Recent Audit Logs</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {logsLoading ? (
                      <TableSkeleton rows={6} />
                    ) : auditLogs.length === 0 ? (
                      <EmptyState
                        className="border-none bg-transparent py-8 shadow-none"
                        title="No audit logs recorded"
                        description="Administrative actions will be logged here as they occur."
                      />
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Action</TableHead>
                            <TableHead>Workspace</TableHead>
                            <TableHead>Actor</TableHead>
                            <TableHead>Entity</TableHead>
                            <TableHead>Time</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {auditLogs.map((log) => (
                            <TableRow key={log.id}>
                              <TableCell className="font-mono text-xs">
                                {log.action}
                              </TableCell>
                              <TableCell>{log.workspaceName}</TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {log.actorEmail ?? 'System'}
                              </TableCell>
                              <TableCell className="text-xs">
                                {log.entityType}
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {new Date(log.occurredAt).toLocaleString()}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </AppShell>
  );
}
