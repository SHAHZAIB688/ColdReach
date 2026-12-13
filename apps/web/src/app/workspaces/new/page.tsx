'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { AppShell } from '@/components/app-shell';
import { Button, Card, Input } from '@/components/ui-primitives';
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
      <div className="mx-auto max-w-lg">
        <Card className="space-y-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
              Create a workspace
            </h1>
            <p className="text-sm text-neutral-600">
              Workspaces isolate team members, settings, and outreach data.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {serverError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-neutral-700" htmlFor="name">
                Workspace name
              </label>
              <Input
                id="name"
                type="text"
                placeholder="Acme Growth"
                {...register('name')}
              />
              {errors.name && (
                <p className="text-xs text-red-600">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-neutral-700" htmlFor="slug">
                Workspace slug (optional)
              </label>
              <Input
                id="slug"
                type="text"
                placeholder="acme-growth"
                {...register('slug')}
              />
              {errors.slug && (
                <p className="text-xs text-red-600">{errors.slug.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Creating workspace...' : 'Create workspace'}
            </Button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
