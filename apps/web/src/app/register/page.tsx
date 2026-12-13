'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { AuthHeader, AuthShell, PasswordInput } from '@/components/auth-shell';
import { Button, Card, Input } from '@/components/ui-primitives';
import { useRegister, useSession } from '@/features/auth/use-auth';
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
  const { data: session, isLoading } = useSession();
  const [serverError, setServerError] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);

  useEffect(() => {
    if (isLoading || !session || devToken || registerMutation.isSuccess) return;
    router.replace(session.workspaces.length === 0 ? '/workspaces/new' : '/dashboard');
  }, [isLoading, session, devToken, registerMutation.isSuccess, router]);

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
    <AuthShell>
      <Card className="space-y-6 shadow-pop">
        <AuthHeader
          title="Create your account"
          description="Register to create or join a ColdReach workspace."
        />

        {devToken ? (
          <div className="space-y-4 rounded-xl border border-success/25 bg-success/10 p-4 text-sm text-foreground">
            <p className="font-medium">Account created!</p>
            <p className="text-muted-foreground">
              In local development, use this verification token to verify your email, or
              continue directly to workspace setup:
            </p>
            <code className="block break-all rounded-lg border border-border bg-surface-muted p-2 text-xs text-foreground">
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
              <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">
                {serverError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-foreground" htmlFor="name">
                Full name
              </label>
              <Input id="name" type="text" placeholder="Alex Rivera" {...register('name')} />
              {errors.name && (
                <p className="text-xs text-danger">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-foreground" htmlFor="email">
                Work email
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
              <label
                className="block text-sm font-medium text-foreground"
                htmlFor="password"
              >
                Password
              </label>
              <PasswordInput
                id="password"
                placeholder="Minimum 8 characters"
                {...register('password')}
              />
              {errors.password && (
                <p className="text-xs text-danger">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Creating account...' : 'Create account'}
            </Button>
          </form>
        )}

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link
            href="/login"
            className="font-medium text-accent transition-colors hover:text-accent-hover hover:underline"
          >
            Sign in
          </Link>
        </p>
      </Card>
    </AuthShell>
  );
}
