'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { AppShell } from '@/components/app-shell';
import { Badge, Button, Card, Input } from '@/components/ui-primitives';
import { useSession, useUpdateAccount } from '@/features/auth/use-auth';
import {
  useAcceptInvitation,
  usePendingInvitations,
  useRejectInvitation,
} from '@/features/workspaces/use-workspaces';
import { ApiError } from '@/lib/api-client';

const accountFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required.').max(120),
    currentPassword: z.string().optional(),
    newPassword: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.newPassword && data.newPassword.length > 0) {
        return data.newPassword.length >= 8 && Boolean(data.currentPassword);
      }
      return true;
    },
    {
      message: 'Provide your current password and at least 8 characters for the new password.',
      path: ['newPassword'],
    },
  );

type AccountFormValues = z.infer<typeof accountFormSchema>;

export default function AccountSettingsPage() {
  const { data: session } = useSession();
  const updateAccount = useUpdateAccount();
  const { data: pendingInvitations } = usePendingInvitations(Boolean(session));
  const acceptInvitation = useAcceptInvitation();
  const rejectInvitation = useRejectInvitation();

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<AccountFormValues>({
    resolver: zodResolver(accountFormSchema),
    defaultValues: { name: '', currentPassword: '', newPassword: '' },
  });

  useEffect(() => {
    if (session?.user) {
      form.reset({
        name: session.user.name ?? '',
        currentPassword: '',
        newPassword: '',
      });
    }
  }, [session?.user, form]);

  const onSubmit = async (values: AccountFormValues) => {
    setError(null);
    setFeedback(null);
    try {
      await updateAccount.mutateAsync({
        name: values.name,
        ...(values.newPassword && values.currentPassword
          ? {
              currentPassword: values.currentPassword,
              newPassword: values.newPassword,
            }
          : {}),
      });
      form.setValue('currentPassword', '');
      form.setValue('newPassword', '');
      setFeedback('Account settings updated.');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to update account.',
      );
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
            Account Settings
          </h1>
          <p className="text-sm text-neutral-600">
            Manage your profile, password, and workspace invitations.
          </p>
        </div>

        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-neutral-900">Profile & Security</h2>
              <p className="text-sm text-neutral-500">{session?.user.email}</p>
            </div>
            <Badge>
              {session?.user.emailVerifiedAt ? 'Email verified' : 'Email unverified'}
            </Badge>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-neutral-700" htmlFor="acc-name">
                Full name
              </label>
              <Input id="acc-name" {...form.register('name')} />
              {form.formState.errors.name && (
                <p className="text-xs text-red-600">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  className="block text-sm font-medium text-neutral-700"
                  htmlFor="current-pw"
                >
                  Current password (to change password)
                </label>
                <Input
                  id="current-pw"
                  type="password"
                  placeholder="••••••••"
                  {...form.register('currentPassword')}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  className="block text-sm font-medium text-neutral-700"
                  htmlFor="new-pw"
                >
                  New password
                </label>
                <Input
                  id="new-pw"
                  type="password"
                  placeholder="Minimum 8 characters"
                  {...form.register('newPassword')}
                />
                {form.formState.errors.newPassword && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.newPassword.message}
                  </p>
                )}
              </div>
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}
            {feedback && <p className="text-sm text-emerald-700">{feedback}</p>}

            <Button type="submit" disabled={form.formState.isSubmitting}>
              Save changes
            </Button>
          </form>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-lg font-semibold text-neutral-900">
            Workspace Invitations
          </h2>
          {!pendingInvitations || pendingInvitations.length === 0 ? (
            <p className="text-sm text-neutral-600">No pending invitations.</p>
          ) : (
            <div className="space-y-3">
              {pendingInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-neutral-900">
                      {inv.workspaceName} <Badge>{inv.role}</Badge>
                    </p>
                    <p className="text-xs text-neutral-500">
                      Invited by {inv.invitedByEmail ?? 'a workspace admin'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => void acceptInvitation.mutateAsync(inv.id)}
                      disabled={acceptInvitation.isPending}
                    >
                      Accept
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => void rejectInvitation.mutateAsync(inv.id)}
                      disabled={rejectInvitation.isPending}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
