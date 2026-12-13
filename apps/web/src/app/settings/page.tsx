'use client';

import { Building2, UserCog } from 'lucide-react';
import Link from 'next/link';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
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
        />

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  Workspace Settings
                </CardTitle>
                {activeWorkspace && <Badge>{activeWorkspace.role}</Badge>}
              </div>
              <CardDescription>
                Manage workspace name, slug, team members, roles, and email
                invitations.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                {activeWorkspace ? activeWorkspace.name : 'No active workspace'}
              </span>
              <Link href="/settings/workspace">
                <Button>Open workspace settings</Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <UserCog className="h-4 w-4 text-muted-foreground" />
                  Account Settings
                </CardTitle>
                <Badge variant={session?.user.emailVerifiedAt ? 'success' : 'warning'}>
                  {session?.user.emailVerifiedAt ? 'Verified' : 'Unverified'}
                </Badge>
              </div>
              <CardDescription>
                Update your profile name, change your password, and respond to
                workspace invitations.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <span className="truncate text-sm text-muted-foreground">
                {session?.user.email}
              </span>
              <Link href="/settings/account">
                <Button variant="secondary">Open account settings</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
