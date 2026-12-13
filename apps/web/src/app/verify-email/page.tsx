'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { AuthHeader, AuthShell } from '@/components/auth-shell';
import { Button, Card, Input } from '@/components/ui-primitives';
import { useVerifyEmail } from '@/features/auth/use-auth';
import { ApiError } from '@/lib/api-client';

const verifyEmailFormSchema = z.object({
  token: z.string().trim().min(10, 'Verification token is required.'),
});

type VerifyEmailFormValues = z.infer<typeof verifyEmailFormSchema>;

function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') ?? '';
  const verifyEmail = useVerifyEmail();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<VerifyEmailFormValues>({
    resolver: zodResolver(verifyEmailFormSchema),
    defaultValues: { token: initialToken },
  });

  const onSubmit = async (values: VerifyEmailFormValues) => {
    setServerError(null);
    try {
      const res = await verifyEmail.mutateAsync(values);
      setSuccessMessage(res.message);
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : 'Unable to verify email.',
      );
    }
  };

  return (
    <Card className="space-y-6 shadow-pop">
      <AuthHeader
        title="Verify your email"
        description="Confirm your email address using the verification token."
      />

      {successMessage ? (
        <div className="space-y-4 rounded-xl border border-success/25 bg-success/10 p-4 text-sm text-foreground">
          <p>{successMessage}</p>
          <Link href="/dashboard" className="inline-block">
            <Button>Continue to dashboard</Button>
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
              Verification token
            </label>
            <Input id="token" type="text" {...register('token')} />
            {errors.token && (
              <p className="text-xs text-danger">{errors.token.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Verifying...' : 'Verify email'}
          </Button>
        </form>
      )}
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthShell>
      <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
        <VerifyEmailForm />
      </Suspense>
    </AuthShell>
  );
}
