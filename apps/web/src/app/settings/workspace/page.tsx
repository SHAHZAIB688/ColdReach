'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { WorkspaceRole } from '@coldreach/shared';
import { z } from 'zod';

import { AppShell } from '@/components/app-shell';
import { Badge, Button, Card, Input } from '@/components/ui-primitives';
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
              Workspace Settings
            </h1>
            <p className="text-sm text-neutral-600">
              Manage workspace details, team members, and invitations.
            </p>
          </div>
          <Link href="/workspaces/new">
            <Button variant="secondary">Create another workspace</Button>
          </Link>
        </div>

        {!activeWorkspace ? (
          <Card className="space-y-3">
            <p className="text-sm text-neutral-600">
              Select or create a workspace to manage its settings.
            </p>
            <Link href="/workspaces/new" className="inline-block">
              <Button>Create workspace</Button>
            </Link>
          </Card>
        ) : (
          <>
            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-neutral-900">General</h2>
                <Badge>{activeWorkspace.role}</Badge>
              </div>

              <form
                onSubmit={settingsForm.handleSubmit(onSaveSettings)}
                className="grid gap-4 sm:grid-cols-2"
              >
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-neutral-700" htmlFor="ws-name">
                    Workspace name
                  </label>
                  <Input
                    id="ws-name"
                    disabled={!canManage}
                    {...settingsForm.register('name')}
                  />
                  {settingsForm.formState.errors.name && (
                    <p className="text-xs text-red-600">
                      {settingsForm.formState.errors.name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-neutral-700" htmlFor="ws-slug">
                    Workspace slug
                  </label>
                  <Input
                    id="ws-slug"
                    disabled={!canManage}
                    {...settingsForm.register('slug')}
                  />
                  {settingsForm.formState.errors.slug && (
                    <p className="text-xs text-red-600">
                      {settingsForm.formState.errors.slug.message}
                    </p>
                  )}
                </div>

                {settingsError && (
                  <p className="text-sm text-red-600 sm:col-span-2">{settingsError}</p>
                )}
                {settingsFeedback && (
                  <p className="text-sm text-emerald-700 sm:col-span-2">
                    {settingsFeedback}
                  </p>
                )}

                {canManage && (
                  <div className="sm:col-span-2">
                    <Button
                      type="submit"
                      disabled={settingsForm.formState.isSubmitting}
                    >
                      Save settings
                    </Button>
                  </div>
                )}
              </form>
            </Card>

            {canManage && (
              <Card className="space-y-4">
                <h2 className="text-lg font-semibold text-neutral-900">
                  Invite team member
                </h2>
                <form
                  onSubmit={inviteForm.handleSubmit(onInvite)}
                  className="flex flex-wrap items-start gap-3"
                >
                  <div className="min-w-[240px] flex-1 space-y-1">
                    <Input
                      type="email"
                      placeholder="colleague@company.com"
                      {...inviteForm.register('email')}
                    />
                    {inviteForm.formState.errors.email && (
                      <p className="text-xs text-red-600">
                        {inviteForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>
                  <select
                    className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                    {...inviteForm.register('role')}
                  >
                    <option value="MEMBER">Member</option>
                    <option value="ADMIN">Admin</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                  <Button type="submit" disabled={inviteForm.formState.isSubmitting}>
                    Send invite
                  </Button>
                </form>

                {inviteError && <p className="text-sm text-red-600">{inviteError}</p>}
                {inviteFeedback && (
                  <p className="break-all text-sm text-emerald-700">{inviteFeedback}</p>
                )}

                {invitations && invitations.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h3 className="text-sm font-semibold text-neutral-700">
                      Workspace invitations
                    </h3>
                    <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
                      {invitations.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                        >
                          <div>
                            <p className="font-medium text-neutral-900">{inv.email}</p>
                            <p className="text-xs text-neutral-500">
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
              </Card>
            )}

            <Card className="space-y-4">
              <h2 className="text-lg font-semibold text-neutral-900">Members</h2>
              {memberError && <p className="text-sm text-red-600">{memberError}</p>}
              <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
                {(members ?? []).map((member) => {
                  const isSelf = member.userId === session?.user.id;
                  const canRemove =
                    isSelf ||
                    isOwner ||
                    (activeWorkspace.role === 'ADMIN' &&
                      member.role !== 'OWNER' &&
                      member.role !== 'ADMIN');

                  return (
                    <div
                      key={member.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-neutral-900">
                          {member.name || member.email}{' '}
                          {isSelf && <Badge>You</Badge>}
                        </p>
                        <p className="text-xs text-neutral-500">{member.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {isOwner ? (
                          <select
                            aria-label={`Role for ${member.email}`}
                            value={member.role}
                            onChange={(e) =>
                              void handleRoleChange(
                                member.id,
                                e.target.value as WorkspaceRole,
                              )
                            }
                            className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                          >
                            <option value="OWNER">Owner</option>
                            <option value="ADMIN">Admin</option>
                            <option value="MEMBER">Member</option>
                            <option value="VIEWER">Viewer</option>
                          </select>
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
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
