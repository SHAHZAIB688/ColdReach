'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Inbox, Mail, UserCog, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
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
} from '@/components/ui';
import { useSession, useUpdateAccount } from '@/features/auth/use-auth';
import {
  useAcceptInvitation,
  usePendingInvitations,
  useRejectInvitation,
} from '@/features/workspaces/use-workspaces';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';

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
        <PageHeader
          title="Account Settings"
          description="Manage your profile, password, and workspace invitations."
          icon={<UserCog className="h-5 w-5" />}
        />

        <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          <SettingsSectionNav active="account" />

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <UserRound className="h-5 w-5" />
                    </span>
                    <div>
                      <CardTitle>Profile &amp; Security</CardTitle>
                      <CardDescription>{session?.user.email}</CardDescription>
                    </div>
                  </div>
                  <Badge
                    variant={session?.user.emailVerifiedAt ? 'success' : 'warning'}
                  >
                    {session?.user.emailVerifiedAt ? 'Email verified' : 'Email unverified'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                  <FormField
                    label="Full name"
                    htmlFor="acc-name"
                    error={form.formState.errors.name?.message}
                  >
                    <Input id="acc-name" {...form.register('name')} />
                  </FormField>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <FormField
                      label="Current password (to change password)"
                      htmlFor="current-pw"
                    >
                      <Input
                        id="current-pw"
                        type="password"
                        placeholder="••••••••"
                        {...form.register('currentPassword')}
                      />
                    </FormField>

                    <FormField
                      label="New password"
                      htmlFor="new-pw"
                      error={form.formState.errors.newPassword?.message}
                      hint="Minimum 8 characters"
                    >
                      <Input
                        id="new-pw"
                        type="password"
                        placeholder="Minimum 8 characters"
                        {...form.register('newPassword')}
                      />
                    </FormField>
                  </div>

                  {error && (
                    <p className="rounded-xl border border-red-500/25 bg-red-500/5 px-3 py-2 text-sm text-danger">
                      {error}
                    </p>
                  )}
                  {feedback && (
                    <p className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
                      {feedback}
                    </p>
                  )}

                  <div className="flex justify-end">
                    <Button type="submit" disabled={form.formState.isSubmitting}>
                      Save changes
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Mail className="h-5 w-5" />
                  </span>
                  <div>
                    <CardTitle>Workspace Invitations</CardTitle>
                    <CardDescription>
                      Pending invitations addressed to you.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {!pendingInvitations || pendingInvitations.length === 0 ? (
                  <EmptyState
                    className="border-none bg-transparent py-8 shadow-none"
                    icon={<Inbox className="h-5 w-5" />}
                    title="No pending invitations."
                    description="Workspace invitations sent to your email will appear here."
                  />
                ) : (
                  <div className="space-y-3">
                    {pendingInvitations.map((inv) => (
                      <div
                        key={inv.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/40 p-3.5"
                      >
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                            {inv.workspaceName}
                            <Badge variant="info">{inv.role}</Badge>
                          </p>
                          <p className="text-xs text-muted-foreground">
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
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
