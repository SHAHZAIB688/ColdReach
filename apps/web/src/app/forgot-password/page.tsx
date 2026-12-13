'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button, Card, Input } from '@/components/ui-primitives';
import { useForgotPassword } from '@/features/auth/use-auth';
import { ApiError } from '@/lib/api-client';

const forgotPasswordFormSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;

export default function ForgotPasswordPage() {
  const forgotPassword = useForgotPassword();
  const [serverError, setServerError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; devToken?: string } | null>(
    null,
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setServerError(null);
    try {
      const response = await forgotPassword.mutateAsync(values);
      setResult(response);
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : 'Unable to process request.',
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
            Reset your password
          </h1>
          <p className="text-sm text-neutral-600">
            Enter your email address and we will send password reset instructions.
          </p>
        </div>

        {result ? (
          <div className="space-y-4 rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-800">
            <p>{result.message}</p>
            {result.devToken && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-neutral-600">
                  Local development reset token:
                </p>
                <code className="block break-all rounded bg-white p-2 text-xs">
                  {result.devToken}
                </code>
                <Link
                  href={`/reset-password?token=${encodeURIComponent(result.devToken)}`}
                  className="inline-block"
                >
                  <Button>Continue to reset password</Button>
                </Link>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {serverError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-neutral-700" htmlFor="email">
                Email address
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

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Sending...' : 'Send reset instructions'}
            </Button>
          </form>
        )}

        <p className="text-center text-sm text-neutral-600">
          Remembered your password?{' '}
          <Link href="/login" className="font-medium text-neutral-900 underline">
            Back to sign in
          </Link>
        </p>
      </Card>
    </main>
  );
}
