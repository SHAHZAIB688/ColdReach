'use client';

import {
  BarChart3,
  Bell,
  ChevronDown,
  CreditCard,
  Inbox,
  LayoutDashboard,
  ListFilter,
  LogOut,
  Mail,
  MailWarning,
  Menu,
  Moon,
  Send,
  Settings,
  ShieldCheck,
  Sun,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

import { useTheme } from '@/app/providers';
import {
  Badge,
  Dropdown,
  DropdownItem,
  DropdownSeparator,
} from '@/components/ui';
import { useLogout, useResendVerification, useSession } from '@/features/auth/use-auth';
import { usePendingInvitations } from '@/features/workspaces/use-workspaces';
import { cn } from '@/lib/utils';
import { WorkspaceSwitcher } from './workspace-switcher';

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  matchPrefix?: string;
}

const primaryNav: NavItem[] = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Leads', href: '/leads', icon: Users },
  { label: 'Lead Lists', href: '/lead-lists', icon: ListFilter },
  { label: 'Email Accounts', href: '/email-accounts', icon: Mail },
  { label: 'Campaigns', href: '/campaigns', icon: Send },
  { label: 'Inbox', href: '/inbox', icon: Inbox },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
];

const secondaryNav: NavItem[] = [
  { label: 'Settings', href: '/settings', icon: Settings, matchPrefix: '/settings' },
  { label: 'Billing', href: '/billing', icon: CreditCard },
];

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { data: session, isLoading, isError } = useSession();
  const { data: pendingInvitations } = usePendingInvitations(Boolean(session));
  const logout = useLogout();
  const resendVerification = useResendVerification();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && (isError || !session)) {
      router.replace('/login');
    }
  }, [isLoading, isError, session, router]);

  if (isLoading || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Loading ColdReach...
      </div>
    );
  }

  const handleLogout = async () => {
    await logout.mutateAsync();
    router.replace('/login');
  };

  const handleResendVerification = async () => {
    const res = await resendVerification.mutateAsync();
    setVerificationMessage(
      res.devToken ? `${res.message} Dev token: ${res.devToken}` : res.message,
    );
  };

  const notificationCount =
    (pendingInvitations?.length ?? 0) + (session.user.emailVerifiedAt ? 0 : 1);

  const renderNavLink = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = item.matchPrefix
      ? pathname.startsWith(item.matchPrefix)
      : pathname === item.href;

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileMenuOpen(false)}
        className={cn(
          'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
          isActive
            ? 'bg-accent text-accent-foreground'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span>{item.label}</span>
      </Link>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-xs font-bold text-accent-foreground">
              CR
            </span>
            ColdReach
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Primary navigation">
          {primaryNav.map(renderNavLink)}
        </nav>
      </div>

      <div className="space-y-1 border-t border-border pt-4">
        {secondaryNav.map(renderNavLink)}
        {session.user.isPlatformAdmin &&
          renderNavLink({
            label: 'Admin',
            href: '/admin',
            icon: ShieldCheck,
          })}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-border bg-surface lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="h-full w-64 border-r border-border bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation */}
        <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation"
                className="rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <WorkspaceSwitcher
                workspaces={session.workspaces}
                activeWorkspaceId={session.activeWorkspaceId}
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              {/* Notification Area */}
              <Dropdown
                trigger={
                  <button
                    type="button"
                    aria-label="Notifications"
                    className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <Bell className="h-4 w-4" />
                    {notificationCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-semibold text-white">
                        {notificationCount}
                      </span>
                    )}
                  </button>
                }
              >
                <div className="px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Notifications
                </div>
                {notificationCount === 0 ? (
                  <div className="px-2.5 py-3 text-xs text-muted-foreground">
                    You are all caught up.
                  </div>
                ) : (
                  <>
                    {!session.user.emailVerifiedAt && (
                      <DropdownItem onClick={() => router.push('/verify-email')}>
                        <MailWarning className="h-4 w-4 text-amber-500" />
                        <span>Verify your email address</span>
                      </DropdownItem>
                    )}
                    {(pendingInvitations ?? []).map((inv) => (
                      <DropdownItem
                        key={inv.id}
                        onClick={() => router.push('/settings/account')}
                      >
                        <Users className="h-4 w-4 text-blue-500" />
                        <span className="truncate">
                          Invite to {inv.workspaceName}
                        </span>
                      </DropdownItem>
                    ))}
                  </>
                )}
              </Dropdown>

              {/* User Profile Menu */}
              <Dropdown
                trigger={
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs font-semibold uppercase">
                      {(session.user.name ?? session.user.email).slice(0, 2)}
                    </span>
                    <span className="hidden max-w-[120px] truncate sm:inline">
                      {session.user.name || session.user.email}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                }
              >
                <div className="px-2.5 py-2">
                  <p className="truncate text-sm font-medium text-foreground">
                    {session.user.name || 'ColdReach User'}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {session.user.email}
                  </p>
                  <div className="mt-1.5">
                    <Badge variant={session.user.emailVerifiedAt ? 'success' : 'warning'}>
                      {session.user.emailVerifiedAt ? 'Verified' : 'Unverified'}
                    </Badge>
                  </div>
                </div>
                <DropdownSeparator />
                <DropdownItem onClick={() => router.push('/settings/account')}>
                  <UserCog className="h-4 w-4" />
                  Account settings
                </DropdownItem>
                <DropdownItem onClick={() => router.push('/settings/workspace')}>
                  <Settings className="h-4 w-4" />
                  Workspace settings
                </DropdownItem>
                <DropdownSeparator />
                <DropdownItem
                  danger
                  onClick={() => void handleLogout()}
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </DropdownItem>
              </Dropdown>
            </div>
          </div>
        </header>

        {!session.user.emailVerifiedAt && (
          <div className="border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 sm:px-6">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MailWarning className="h-4 w-4 shrink-0" />
                <span>
                  Your email ({session.user.email}) is not verified yet.
                  {verificationMessage && (
                    <span className="ml-2 font-medium">{verificationMessage}</span>
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleResendVerification()}
                  disabled={resendVerification.isPending}
                  className="font-medium underline hover:no-underline"
                >
                  Resend verification
                </button>
                <span>·</span>
                <Link href="/verify-email" className="font-medium underline hover:no-underline">
                  Enter token
                </Link>
              </div>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
