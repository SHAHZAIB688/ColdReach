'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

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
    <Card className="w-full max-w-md space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
          ColdReach
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
          Choose a new password
        </h1>
        <p className="text-sm text-neutral-600">
          Enter your reset token and a strong new password.
        </p>
      </div>

      {successMessage ? (
        <div className="space-y-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p>{successMessage}</p>
          <Link href="/login" className="inline-block">
            <Button>Sign in</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-neutral-700" htmlFor="token">
              Reset token
            </label>
            <Input id="token" type="text" {...register('token')} />
            {errors.token && (
              <p className="text-xs text-red-600">{errors.token.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              className="block text-sm font-medium text-neutral-700"
              htmlFor="password"
            >
              New password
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
            {isSubmitting ? 'Resetting...' : 'Reset password'}
          </Button>
        </form>
      )}
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12">
      <Suspense fallback={<div className="text-sm text-neutral-600">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
