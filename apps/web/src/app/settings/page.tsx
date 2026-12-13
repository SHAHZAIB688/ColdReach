'use client';

import { Building2, ChevronRight, Settings, UserCog } from 'lucide-react';
import Link from 'next/link';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui';
import { useSession } from '@/features/auth/use-auth';

export default function SettingsHubPage() {
  const { data: session } = useSession();
  const activeWorkspace = session?.workspaces.find(
    (w) => w.id === session.activeWorkspaceId,
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Settings"
          description="Configure your workspace team, roles, and personal account security."
          icon={<Settings className="h-5 w-5" />}
        />

        <div className="grid gap-6 md:grid-cols-2">
          <Link
            href="/settings/workspace"
            className="group flex flex-col rounded-2xl border border-border bg-surface p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-pop"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <Building2 className="h-5 w-5" />
              </span>
              {activeWorkspace && <Badge>{activeWorkspace.role}</Badge>}
            </div>
            <h2 className="mt-4 text-base font-semibold tracking-tight text-foreground">
              Workspace Settings
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              Manage workspace name, slug, team members, roles, and email
              invitations.
            </p>
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
              <span className="truncate text-sm text-muted-foreground">
                {activeWorkspace ? activeWorkspace.name : 'No active workspace'}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-accent">
                Open workspace settings
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </Link>

          <Link
            href="/settings/account"
            className="group flex flex-col rounded-2xl border border-border bg-surface p-6 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-pop"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <UserCog className="h-5 w-5" />
              </span>
              <Badge
                variant={session?.user.emailVerifiedAt ? 'success' : 'warning'}
              >
                {session?.user.emailVerifiedAt ? 'Verified' : 'Unverified'}
              </Badge>
            </div>
            <h2 className="mt-4 text-base font-semibold tracking-tight text-foreground">
              Account Settings
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              Update your profile name, change your password, and respond to
              workspace invitations.
            </p>
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
              <span className="truncate text-sm text-muted-foreground">
                {session?.user.email}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-accent">
                Open account settings
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
