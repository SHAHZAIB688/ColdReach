'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { AuthHeader, AuthShell } from '@/components/auth-shell';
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
    <AuthShell>
      <Card className="space-y-6 shadow-pop">
        <AuthHeader
          title="Reset your password"
          description="Enter your email address and we will send password reset instructions."
        />

        {result ? (
          <div className="space-y-4 rounded-xl border border-border bg-surface-muted p-4 text-sm text-foreground">
            <p>{result.message}</p>
            {result.devToken && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Local development reset token:
                </p>
                <code className="block break-all rounded-lg border border-border bg-surface p-2 text-xs">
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
              <div className="rounded-xl border border-danger/25 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">
                {serverError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-foreground" htmlFor="email">
                Email address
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

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Sending...' : 'Send reset instructions'}
            </Button>
          </form>
        )}

        <p className="text-center text-sm text-muted-foreground">
          Remembered your password?{' '}
          <Link
            href="/login"
            className="font-medium text-accent transition-colors hover:text-accent-hover hover:underline"
          >
            Back to sign in
          </Link>
        </p>
      </Card>
    </AuthShell>
  );
}
