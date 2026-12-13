'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { AuthHeader, AuthShell, PasswordInput } from '@/components/auth-shell';
import { Button, Card, Input } from '@/components/ui-primitives';
import { useLogin, useSession } from '@/features/auth/use-auth';
import { ApiError } from '@/lib/api-client';

const loginFormSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export default function LoginPage() {
  const router = useRouter();
  const loginMutation = useLogin();
  const { data: session, isLoading } = useSession();
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (isLoading || !session) return;
    router.replace(session.workspaces.length === 0 ? '/workspaces/new' : '/dashboard');
  }, [isLoading, session, router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const session = await loginMutation.mutateAsync(values);
      if (session.workspaces.length === 0) {
        router.replace('/workspaces/new');
      } else {
        router.replace('/dashboard');
      }
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    }
  };

  return (
    <AuthShell>
      <Card className="space-y-6 shadow-pop">
        <AuthHeader
          title="Sign in to ColdReach"
          description="Enter your email and password to access your workspaces."
        />

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-foreground" htmlFor="email">
              Email
            </label>
            <Input
              id="email"
              type="email"
              placeholder="alex@company.com"
              {...register('email')}
            />
            {errors.email && (
              <p className="text-xs text-danger">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                className="block text-sm font-medium text-foreground"
                htmlFor="password"
              >
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-accent transition-colors hover:text-accent-hover hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              placeholder="••••••••"
              {...register('password')}
            />
            {errors.password && (
              <p className="text-xs text-danger">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          New to ColdReach?{' '}
          <Link
            href="/signup"
            className="font-medium text-accent transition-colors hover:text-accent-hover hover:underline"
          >
            Create an account
          </Link>
        </p>
      </Card>
    </AuthShell>
  );
}
