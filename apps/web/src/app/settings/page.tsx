'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Settings, UserRound } from 'lucide-react';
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
  FormField,
  Input,
} from '@/components/ui';
import { useSession, useUpdateAccount } from '@/features/auth/use-auth';
import { ApiError } from '@/lib/api-client';

const settingsFormSchema = z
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

type SettingsFormValues = z.infer<typeof settingsFormSchema>;

export default function SettingsPage() {
  const { data: session } = useSession();
  const updateAccount = useUpdateAccount();

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsFormSchema),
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

  const onSubmit = async (values: SettingsFormValues) => {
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
      setFeedback('Settings updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update settings.');
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Settings"
          description="Manage your profile name and account security."
          icon={<Settings className="h-5 w-5" />}
        />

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
              <Badge variant={session?.user.emailVerifiedAt ? 'success' : 'warning'}>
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
      </div>
    </AppShell>
  );
}
