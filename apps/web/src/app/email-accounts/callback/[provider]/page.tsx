'use client';

import { Loader2, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';

import { AppShell } from '@/components/app-shell';
import { Button, Card } from '@/components/ui';
import { useSession } from '@/features/auth/use-auth';
import { useCompleteOAuth } from '@/features/email-accounts/use-email-accounts';
import { ApiError } from '@/lib/api-client';

function OAuthCallbackHandler() {
  const params = useParams<{ provider: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session } = useSession();
  const workspaceId = session?.activeWorkspaceId ?? null;
  const completeOAuth = useCompleteOAuth(workspaceId);
  const startedRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (startedRef.current || !workspaceId) return;

    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const oauthError = searchParams.get('error');
    const providerUpper = params.provider?.toUpperCase();

    if (oauthError) {
      setError(`Provider returned error: ${oauthError}`);
      return;
    }

    if (
      !code ||
      !state ||
      (providerUpper !== 'GMAIL' && providerUpper !== 'MICROSOFT')
    ) {
      setError('Missing or invalid OAuth callback parameters.');
      return;
    }

    startedRef.current = true;
    void completeOAuth
      .mutateAsync({
        provider: providerUpper,
        input: { code, state },
      })
      .then(() => {
        router.replace('/email-accounts');
      })
      .catch((err: unknown) => {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to complete OAuth connection.',
        );
      });
  }, [workspaceId, params.provider, searchParams, completeOAuth, router]);

  return (
    <Card className="motion-pop mx-auto flex max-w-md flex-col items-center gap-4 text-center">
      <span
        className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
          error ? 'bg-danger/10 text-danger' : 'grad-soft text-accent'
        }`}
      >
        {error ? (
          <TriangleAlert className="h-6 w-6" />
        ) : (
          <Loader2 className="h-6 w-6 animate-spin" />
        )}
      </span>
      <h1 className="text-lg font-semibold text-foreground">
        Completing Email Connection
      </h1>
      {error ? (
        <div className="space-y-4">
          <p className="text-sm text-danger">{error}</p>
          <Link href="/email-accounts" className="inline-block">
            <Button variant="secondary">Back to Email Accounts</Button>
          </Link>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Exchanging authorization code and encrypting credentials...
        </p>
      )}
    </Card>
  );
}

export default function EmailOAuthCallbackPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="mx-auto flex max-w-md items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Processing OAuth callback...
          </div>
        }
      >
        <OAuthCallbackHandler />
      </Suspense>
    </AppShell>
  );
}
