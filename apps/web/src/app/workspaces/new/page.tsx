'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  Check,
  Mail,
  Send,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import { Button, Card, CardContent, FormField, Input } from '@/components/ui';
import { useCreateWorkspace } from '@/features/workspaces/use-workspaces';
import { ApiError } from '@/lib/api-client';

const createWorkspaceFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Workspace name must be at least 2 characters.')
    .max(80, 'Workspace name must be at most 80 characters.'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^(?:|[a-z0-9]+(?:-[a-z0-9]+)*)$/, 'Use lowercase letters, numbers, and hyphens.')
    .optional(),
});

type CreateWorkspaceFormValues = z.infer<typeof createWorkspaceFormSchema>;

const benefits = [
  {
    icon: Users,
    title: 'Organize leads',
    description: 'Collect, import, and track prospects in structured lead lists.',
  },
  {
    icon: Send,
    title: 'Run campaigns',
    description: 'Build outreach sequences and send them from this workspace.',
  },
  {
    icon: Mail,
    title: 'Connect email accounts',
    description: 'Link sending inboxes and monitor replies in one place.',
  },
  {
    icon: UserPlus,
    title: 'Invite teammates',
    description: 'Add members and assign owner, admin, member, or viewer roles.',
  },
];

export default function NewWorkspacePage() {
  const router = useRouter();
  const createWorkspace = useCreateWorkspace();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateWorkspaceFormValues>({
    resolver: zodResolver(createWorkspaceFormSchema),
    defaultValues: { name: '', slug: '' },
  });

  const onSubmit = async (values: CreateWorkspaceFormValues) => {
    setServerError(null);
    try {
      await createWorkspace.mutateAsync({
        name: values.name,
        ...(values.slug ? { slug: values.slug } : {}),
      });
      router.replace('/dashboard');
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : 'Unable to create workspace.',
      );
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader
          title="Create a workspace"
          description="Workspaces isolate team members, settings, and outreach data."
          icon={<Building2 className="h-5 w-5" />}
        />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Card>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                {serverError && (
                  <div className="rounded-xl border border-red-500/25 bg-red-500/5 px-3 py-2 text-sm text-danger">
                    {serverError}
                  </div>
                )}

                <FormField
                  label="Workspace name"
                  htmlFor="name"
                  error={errors.name?.message}
                >
                  <Input
                    id="name"
                    type="text"
                    placeholder="Acme Growth"
                    {...register('name')}
                  />
                </FormField>

                <FormField
                  label="Workspace slug (optional)"
                  htmlFor="slug"
                  error={errors.slug?.message}
                  hint="Lowercase letters, numbers, and hyphens."
                >
                  <Input
                    id="slug"
                    type="text"
                    placeholder="acme-growth"
                    {...register('slug')}
                  />
                </FormField>

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating workspace...' : 'Create workspace'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="h-fit bg-surface-muted/40">
            <CardContent>
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Sparkles className="h-4 w-4" />
                </span>
                <h2 className="text-sm font-semibold text-foreground">
                  Everything in one workspace
                </h2>
              </div>
              <ul className="space-y-4">
                {benefits.map((benefit) => {
                  const Icon = benefit.icon;
                  return (
                    <li key={benefit.title} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                          {benefit.title}
                        </p>
                        <p className="text-xs leading-5 text-muted-foreground">
                          {benefit.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
