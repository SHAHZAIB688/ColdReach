'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  Mail,
  Send,
  UserCog,
  UserPlus,
  UserRound,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { WorkspaceRole } from '@coldreach/shared';
import { z } from 'zod';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  FormField,
  Input,
  Select,
} from '@/components/ui';
import { useSession } from '@/features/auth/use-auth';
import {
  useInviteMember,
  useRemoveMember,
  useRevokeInvitation,
  useUpdateMemberRole,
  useUpdateWorkspace,
  useWorkspaceDetail,
  useWorkspaceInvitations,
  useWorkspaceMembers,
} from '@/features/workspaces/use-workspaces';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';

const workspaceSettingsSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, 'Slug must be at least 2 characters.')
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens.'),
});

const inviteFormSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  role: z.enum(['ADMIN', 'MEMBER', 'VIEWER']),
});

type WorkspaceSettingsValues = z.infer<typeof workspaceSettingsSchema>;
type InviteFormValues = z.infer<typeof inviteFormSchema>;

function SettingsSectionNav({ active }: { active: 'account' | 'workspace' }) {
  const items = [
    { label: 'Overview', href: '/settings', icon: UserCog, key: 'overview' },
    { label: 'Account', href: '/settings/account', icon: UserRound, key: 'account' },
    { label: 'Workspace', href: '/settings/workspace', icon: Building2, key: 'workspace' },
  ];
  return (
    <nav
      aria-label="Settings sections"
      className="flex gap-1.5 overflow-x-auto rounded-2xl border border-border bg-surface p-2 shadow-card lg:sticky lg:top-24 lg:flex-col lg:gap-1 lg:overflow-visible lg:self-start"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = item.key === active;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
              isActive
                ? 'bg-accent-soft text-accent'
                : 'text-muted-foreground hover:bg-accent-soft/60 hover:text-accent',
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export default function WorkspaceSettingsPage() {
  const { data: session } = useSession();
  const activeWorkspace = session?.workspaces.find(
    (w) => w.id === session.activeWorkspaceId,
  );
  const workspaceId = activeWorkspace?.id ?? null;
  const canManage =
    activeWorkspace?.role === 'OWNER' || activeWorkspace?.role === 'ADMIN';
  const isOwner = activeWorkspace?.role === 'OWNER';

  const { data: detail } = useWorkspaceDetail(workspaceId);
  const { data: members } = useWorkspaceMembers(workspaceId);
  const { data: invitations } = useWorkspaceInvitations(workspaceId, canManage);

  const updateWorkspace = useUpdateWorkspace(workspaceId);
  const inviteMember = useInviteMember(workspaceId);
  const updateMemberRole = useUpdateMemberRole(workspaceId);
  const removeMember = useRemoveMember(workspaceId);
  const revokeInvitation = useRevokeInvitation(workspaceId);

  const [settingsFeedback, setSettingsFeedback] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [memberError, setMemberError] = useState<string | null>(null);

  const settingsForm = useForm<WorkspaceSettingsValues>({
    resolver: zodResolver(workspaceSettingsSchema),
    defaultValues: { name: '', slug: '' },
  });

  const inviteForm = useForm<InviteFormValues>({
    resolver: zodResolver(inviteFormSchema),
    defaultValues: { email: '', role: 'MEMBER' },
  });

  useEffect(() => {
    if (detail) {
      settingsForm.reset({ name: detail.name, slug: detail.slug });
    }
  }, [detail, settingsForm]);

  const onSaveSettings = async (values: WorkspaceSettingsValues) => {
    setSettingsError(null);
    setSettingsFeedback(null);
    try {
      await updateWorkspace.mutateAsync(values);
      setSettingsFeedback('Workspace settings saved.');
    } catch (err) {
      setSettingsError(
        err instanceof ApiError ? err.message : 'Unable to update workspace.',
      );
    }
  };

  const onInvite = async (values: InviteFormValues) => {
    setInviteError(null);
    setInviteFeedback(null);
    try {
      const res = await inviteMember.mutateAsync(values);
      inviteForm.reset({ email: '', role: 'MEMBER' });
      setInviteFeedback(
        res.inviteToken
          ? `Invitation sent to ${res.invitation.email}. Dev token: ${res.inviteToken}`
          : `Invitation sent to ${res.invitation.email}.`,
      );
    } catch (err) {
      setInviteError(
        err instanceof ApiError ? err.message : 'Unable to send invitation.',
      );
    }
  };

  const handleRoleChange = async (memberId: string, role: WorkspaceRole) => {
    setMemberError(null);
    try {
      await updateMemberRole.mutateAsync({ memberId, input: { role } });
    } catch (err) {
      setMemberError(
        err instanceof ApiError ? err.message : 'Unable to update role.',
      );
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    setMemberError(null);
    try {
      await removeMember.mutateAsync(memberId);
    } catch (err) {
      setMemberError(
        err instanceof ApiError ? err.message : 'Unable to remove member.',
      );
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Workspace Settings"
          description="Manage workspace details, team members, and invitations."
          icon={<Building2 className="h-5 w-5" />}
          actions={
            <Link href="/workspaces/new">
              <Button variant="secondary">Create another workspace</Button>
            </Link>
          }
        />

        {!activeWorkspace ? (
          <EmptyState
            title="Select or create a workspace to manage its settings."
            description="Workspaces group your team, data, and outreach configuration."
            action={
              <Link href="/workspaces/new">
                <Button>Create workspace</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
            <SettingsSectionNav active="workspace" />

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <div>
                        <CardTitle>General</CardTitle>
                        <CardDescription>
                          Workspace name and URL slug.
                        </CardDescription>
                      </div>
                    </div>
                    <Badge>{activeWorkspace.role}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={settingsForm.handleSubmit(onSaveSettings)}
                    className="space-y-5"
                  >
                    <div className="grid gap-5 sm:grid-cols-2">
                      <FormField
                        label="Workspace name"
                        htmlFor="ws-name"
                        error={settingsForm.formState.errors.name?.message}
                      >
                        <Input
                          id="ws-name"
                          disabled={!canManage}
                          {...settingsForm.register('name')}
                        />
                      </FormField>

                      <FormField
                        label="Workspace slug"
                        htmlFor="ws-slug"
                        error={settingsForm.formState.errors.slug?.message}
                        hint="Lowercase letters, numbers, and hyphens."
                      >
                        <Input
                          id="ws-slug"
                          disabled={!canManage}
                          {...settingsForm.register('slug')}
                        />
                      </FormField>
                    </div>

                    {settingsError && (
                      <p className="rounded-xl border border-red-500/25 bg-red-500/5 px-3 py-2 text-sm text-danger">
                        {settingsError}
                      </p>
                    )}
                    {settingsFeedback && (
                      <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
                        {settingsFeedback}
                      </p>
                    )}

                    {canManage && (
                      <div className="flex justify-end">
                        <Button
                          type="submit"
                          disabled={settingsForm.formState.isSubmitting}
                        >
                          Save settings
                        </Button>
                      </div>
                    )}
                  </form>
                </CardContent>
              </Card>

              {canManage && (
                <Card>
                  <CardHeader>
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                        <UserPlus className="h-5 w-5" />
                      </span>
                      <div>
                        <CardTitle>Invite team member</CardTitle>
                        <CardDescription>
                          Send an email invitation to join this workspace.
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <form
                      onSubmit={inviteForm.handleSubmit(onInvite)}
                      className="flex flex-wrap items-start gap-3"
                    >
                      <div className="min-w-[220px] flex-1">
                        <FormField
                          label="Email address"
                          htmlFor="invite-email"
                          error={inviteForm.formState.errors.email?.message}
                        >
                          <Input
                            id="invite-email"
                            type="email"
                            placeholder="colleague@company.com"
                            {...inviteForm.register('email')}
                          />
                        </FormField>
                      </div>
                      <div className="w-40">
                        <FormField label="Role" htmlFor="invite-role">
                          <Select id="invite-role" {...inviteForm.register('role')}>
                            <option value="MEMBER">Member</option>
                            <option value="ADMIN">Admin</option>
                            <option value="VIEWER">Viewer</option>
                          </Select>
                        </FormField>
                      </div>
                      <div className="flex flex-col justify-end">
                        <span
                          aria-hidden="true"
                          className="hidden h-[22px] sm:block"
                        />
                        <Button
                          type="submit"
                          disabled={inviteForm.formState.isSubmitting}
                        >
                          <Send className="h-4 w-4" />
                          Send invite
                        </Button>
                      </div>
                    </form>

                    {inviteError && (
                      <p className="mt-4 rounded-xl border border-red-500/25 bg-red-500/5 px-3 py-2 text-sm text-danger">
                        {inviteError}
                      </p>
                    )}
                    {inviteFeedback && (
                      <p className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm break-all text-emerald-700">
                        {inviteFeedback}
                      </p>
                    )}

                    {invitations && invitations.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-border pt-4">
                        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                          <Mail className="h-4 w-4 text-muted-foreground" />
                          Workspace invitations
                        </h3>
                        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                          {invitations.map((inv) => (
                            <div
                              key={inv.id}
                              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium text-foreground">
                                  {inv.email}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Role: {inv.role} · Status: {inv.status}
                                </p>
                              </div>
                              {inv.status === 'PENDING' && (
                                <Button
                                  variant="secondary"
                                  onClick={() => void revokeInvitation.mutateAsync(inv.id)}
                                  disabled={revokeInvitation.isPending}
                                >
                                  Revoke
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <Users className="h-5 w-5" />
                    </span>
                    <div>
                      <CardTitle>Members</CardTitle>
                      <CardDescription>
                        People with access to this workspace.
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {memberError && (
                    <p className="rounded-xl border border-red-500/25 bg-red-500/5 px-3 py-2 text-sm text-danger">
                      {memberError}
                    </p>
                  )}

                  {!members || members.length === 0 ? (
                    <EmptyState
                      className="border-none bg-transparent py-8 shadow-none"
                      icon={<Users className="h-5 w-5" />}
                      title="No members yet"
                      description="Invite teammates to collaborate in this workspace."
                    />
                  ) : (
                    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                      {members.map((member) => {
                        const isSelf = member.userId === session?.user.id;
                        const canRemove =
                          isSelf ||
                          isOwner ||
                          (activeWorkspace.role === 'ADMIN' &&
                            member.role !== 'OWNER' &&
                            member.role !== 'ADMIN');
                        const initials = (member.name || member.email)
                          .slice(0, 2)
                          .toUpperCase();

                        return (
                          <div
                            key={member.id}
                            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                                {initials}
                              </span>
                              <div className="min-w-0">
                                <p className="flex items-center gap-2 font-medium text-foreground">
                                  <span className="truncate">
                                    {member.name || member.email}
                                  </span>
                                  {isSelf && <Badge>You</Badge>}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {member.email}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {isOwner ? (
                                <Select
                                  aria-label={`Role for ${member.email}`}
                                  value={member.role}
                                  onChange={(e) =>
                                    void handleRoleChange(
                                      member.id,
                                      e.target.value as WorkspaceRole,
                                    )
                                  }
                                  className="h-8 w-auto rounded-lg px-2.5 py-1 text-xs font-medium"
                                >
                                  <option value="OWNER">Owner</option>
                                  <option value="ADMIN">Admin</option>
                                  <option value="MEMBER">Member</option>
                                  <option value="VIEWER">Viewer</option>
                                </Select>
                              ) : (
                                <Badge>{member.role}</Badge>
                              )}
                              {canRemove && (
                                <Button
                                  variant="danger"
                                  onClick={() => void handleRemoveMember(member.id)}
                                  disabled={removeMember.isPending}
                                >
                                  {isSelf ? 'Leave' : 'Remove'}
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
