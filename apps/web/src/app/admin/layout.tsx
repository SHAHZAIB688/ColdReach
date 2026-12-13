'use client';

import { ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { AppShell } from '@/components/app-shell';
import { EmptyState } from '@/components/ui';
import { useSession } from '@/features/auth/use-auth';

/**
 * Shared shell for the `/admin` route namespace.
 *
 * The application shell (sidebar + header + tokens) is reused verbatim. This
 * layout only adds a client-side affordance so non-administrators see a clear
 * message instead of empty tables — the real authorization boundary is the
 * server-side {@link PlatformAdminGuard}, which re-checks `isPlatformAdmin`
 * against the database on every admin API request.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const { data: session } = useSession();
  const isPlatformAdmin = Boolean(session?.user.isPlatformAdmin);

  return (
    <AppShell>
      {isPlatformAdmin ? (
        children
      ) : (
        <EmptyState
          icon={<ShieldAlert className="h-5 w-5 text-red-500" />}
          title="Administrator access required"
          description="Your account does not have platform administrator permissions. Every administrative endpoint independently re-validates this permission on the server."
        />
      )}
    </AppShell>
  );
}
