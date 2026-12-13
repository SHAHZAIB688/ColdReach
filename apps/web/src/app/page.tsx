'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { Button } from '@/components/ui-primitives';
import { useSession } from '@/features/auth/use-auth';

export default function HomePage() {
  const router = useRouter();
  const { data: session, isLoading } = useSession();

  useEffect(() => {
    if (!isLoading && session) {
      if (session.workspaces.length === 0) {
        router.replace('/workspaces/new');
      } else {
        router.replace('/dashboard');
      }
    }
  }, [isLoading, session, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-6 text-neutral-900">
      <section className="max-w-lg space-y-6 rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
          ColdReach
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Multi-tenant cold outreach platform
        </h1>
        <p className="text-sm text-neutral-600">
          Sign in to your workspace or create a new account to get started.
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link href="/login">
            <Button>Sign in</Button>
          </Link>
          <Link href="/register">
            <Button variant="secondary">Create account</Button>
          </Link>
        </div>
      </section>
    </main>
  );
}
