'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button, Card, Input } from '@/components/ui-primitives';
import { useRegister } from '@/features/auth/use-auth';
import { ApiError } from '@/lib/api-client';

const registerFormSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(120),
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be at most 128 characters.'),
});

type RegisterFormValues = z.infer<typeof registerFormSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const registerMutation = useRegister();
  const [serverError, setServerError] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const result = await registerMutation.mutateAsync(values);
      if (result.devVerificationToken) {
        setDevToken(result.devVerificationToken);
        return;
      }
      router.replace('/workspaces/new');
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : 'Unable to create account.',
      );
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12">
      <Card className="w-full max-w-md space-y-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
            ColdReach
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
            Create your account
          </h1>
          <p className="text-sm text-neutral-600">
            Register to create or join a ColdReach workspace.
          </p>
        </div>

        {devToken ? (
          <div className="space-y-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <p className="font-medium">Account created!</p>
            <p>
              In local development, use this verification token to verify your email, or
              continue directly to workspace setup:
            </p>
            <code className="block break-all rounded bg-white p-2 text-xs text-neutral-800">
              {devToken}
            </code>
            <div className="flex flex-wrap gap-2">
              <Link href={`/verify-email?token=${encodeURIComponent(devToken)}`}>
                <Button>Verify email</Button>
              </Link>
              <Link href="/workspaces/new">
                <Button variant="secondary">Continue to workspace</Button>
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {serverError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-neutral-700" htmlFor="name">
                Full name
              </label>
              <Input id="name" type="text" placeholder="Alex Rivera" {...register('name')} />
              {errors.name && (
                <p className="text-xs text-red-600">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-neutral-700" htmlFor="email">
                Work email
              </label>
              <Input
                id="email"
                type="email"
                placeholder="alex@company.com"
                {...register('email')}
              />
              {errors.email && (
                <p className="text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                className="block text-sm font-medium text-neutral-700"
                htmlFor="password"
              >
                Password
              </label>
              <Input
                id="password"
                type="password"
                placeholder="Minimum 8 characters"
                {...register('password')}
              />
              {errors.password && (
                <p className="text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Creating account...' : 'Create account'}
            </Button>
          </form>
        )}

        <p className="text-center text-sm text-neutral-600">
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-neutral-900 underline">
            Sign in
          </Link>
        </p>
      </Card>
    </main>
  );
}
