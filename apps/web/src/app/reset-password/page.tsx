'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { AuthHeader, AuthShell, PasswordInput } from '@/components/auth-shell';
import { Button, Card, Input } from '@/components/ui-primitives';
import { useResetPassword } from '@/features/auth/use-auth';
import { ApiError } from '@/lib/api-client';

const resetPasswordFormSchema = z.object({
  token: z.string().trim().min(10, 'Reset token is required.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be at most 128 characters.'),
});

type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>;

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') ?? '';
  const resetPassword = useResetPassword();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { token: initialToken, password: '' },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setServerError(null);
    try {
      const res = await resetPassword.mutateAsync(values);
      setSuccessMessage(res.message);
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : 'Unable to reset password.',
      );
    }
  };

  return (
    <Card className="space-y-6 shadow-pop">
      <AuthHeader
        title="Choose a new password"
        description="Enter your reset token and a strong new password."
      />

      {successMessage ? (
        <div className="space-y-4 rounded-xl border border-success/25 bg-success/10 p-4 text-sm text-foreground">
          <p>{successMessage}</p>
          <Link href="/login" className="inline-block">
            <Button>Sign in</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-foreground" htmlFor="token">
              Reset token
            </label>
            <Input id="token" type="text" {...register('token')} />
            {errors.token && (
              <p className="text-xs text-danger">{errors.token.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              className="block text-sm font-medium text-foreground"
              htmlFor="password"
            >
              New password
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
            {isSubmitting ? 'Resetting...' : 'Reset password'}
          </Button>
        </form>
      )}
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
