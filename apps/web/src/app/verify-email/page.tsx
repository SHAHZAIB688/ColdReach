'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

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
    <Card className="w-full max-w-md space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
          ColdReach
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
          Verify your email
        </h1>
        <p className="text-sm text-neutral-600">
          Confirm your email address using the verification token.
        </p>
      </div>

      {successMessage ? (
        <div className="space-y-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p>{successMessage}</p>
          <Link href="/dashboard" className="inline-block">
            <Button>Continue to dashboard</Button>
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
              Verification token
            </label>
            <Input id="token" type="text" {...register('token')} />
            {errors.token && (
              <p className="text-xs text-red-600">{errors.token.message}</p>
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
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12">
      <Suspense fallback={<div className="text-sm text-neutral-600">Loading...</div>}>
        <VerifyEmailForm />
      </Suspense>
    </main>
  );
}
