'use client';

import {
  BarChart3,
  Bell,
  Building2,
  ChevronDown,
  CircleHelp,
  CreditCard,
  Gauge,
  HeartPulse,
  Inbox,
  LayoutDashboard,
  ListFilter,
  LogOut,
  Mail,
  MailWarning,
  Megaphone,
  Menu,
  Moon,
  Package,
  PanelLeft,
  Receipt,
  RefreshCw,
  ScrollText,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sun,
  TrendingUp,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';

import { useTheme } from '@/app/providers';
import {
  Badge,
  Breadcrumb,
  Dropdown,
  DropdownItem,
  DropdownSeparator,
  Tooltip,
} from '@/components/ui';
import { useToast } from '@/components/ui/toast';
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

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Prospects',
    items: [
      { label: 'Leads', href: '/leads', icon: Users },
      { label: 'Lead Lists', href: '/lead-lists', icon: ListFilter },
    ],
  },
  {
    label: 'Outreach',
    items: [
      { label: 'Campaigns', href: '/campaigns', icon: Send },
      { label: 'Email Accounts', href: '/email-accounts', icon: Mail },
      { label: 'Inbox', href: '/inbox', icon: Inbox },
    ],
  },
  {
    label: 'Insights',
    items: [{ label: 'Analytics', href: '/analytics', icon: BarChart3 }],
  },
];

const workspaceNav: NavItem[] = [
  { label: 'Settings', href: '/settings', icon: Settings, matchPrefix: '/settings' },
  { label: 'Billing', href: '/billing', icon: CreditCard },
];

/**
 * Role-specific navigation rendered in place of the workspace navigation when a
 * platform administrator is browsing the `/admin` route namespace. It reuses the
 * same sidebar component and link styling; only the route set changes.
 */
const adminNavGroups: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ label: 'Admin Dashboard', href: '/admin/dashboard', icon: Gauge }],
  },
  {
    label: 'Management',
    items: [
      { label: 'Users', href: '/admin/users', icon: Users },
      { label: 'Workspaces', href: '/admin/workspaces', icon: Building2 },
      { label: 'Campaigns', href: '/admin/campaigns', icon: Megaphone },
      { label: 'Email Accounts', href: '/admin/email-accounts', icon: Mail },
    ],
  },
  {
    label: 'Monetization',
    items: [
      { label: 'Subscription Plans', href: '/admin/plans', icon: Package },
      { label: 'Subscriptions', href: '/admin/subscriptions', icon: RefreshCw },
      { label: 'Payments', href: '/admin/payments', icon: Receipt },
      { label: 'Revenue Analytics', href: '/admin/revenue', icon: TrendingUp },
    ],
  },
  {
    label: 'Platform',
    items: [
      { label: 'Platform Analytics', href: '/admin/analytics', icon: BarChart3 },
      { label: 'System Logs', href: '/admin/system-logs', icon: ScrollText },
      { label: 'Email Provider Health', href: '/admin/providers', icon: HeartPulse },
    ],
  },
  {
    label: 'Settings',
    items: [
      { label: 'Platform Settings', href: '/admin/settings', icon: Settings },
      { label: 'Admin Profile', href: '/admin/profile', icon: UserCog },
      { label: 'Audit Logs', href: '/admin/audit-logs', icon: ShieldCheck },
    ],
  },
];

const crumbLabels: Record<string, string> = {
  dashboard: 'Overview',
  leads: 'Leads',
  'lead-lists': 'Lead lists',
  'email-accounts': 'Email accounts',
  campaigns: 'Campaigns',
  inbox: 'Inbox',
  analytics: 'Analytics',
  settings: 'Settings',
  billing: 'Billing',
  admin: 'Admin',
  account: 'Account',
  workspace: 'Workspace',
  callback: 'Connection',
  workspaces: 'Workspaces',
  new: 'New',
  users: 'Users',
  plans: 'Subscription plans',
  subscriptions: 'Subscriptions',
  payments: 'Payments',
  revenue: 'Revenue analytics',
  providers: 'Email provider health',
  'system-logs': 'System logs',
  'audit-logs': 'Audit logs',
  profile: 'Admin profile',
};

function breadcrumbsFor(pathname: string) {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) {
    return [{ label: 'Overview', href: '/dashboard' }];
  }
  return segments.map((segment, index) => {
    const href = `/${segments.slice(0, index + 1).join('/')}`;
    const label = crumbLabels[segment] ?? segment.replace(/-/g, ' ');
    return index < segments.length - 1 ? { label, href } : { label };
  });
}

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { data: session, isLoading, isError } = useSession();
  const { data: pendingInvitations } = usePendingInvitations(Boolean(session));
  const logout = useLogout();
  const resendVerification = useResendVerification();
  const toast = useToast();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState<string | null>(null);
  const [headerQuery, setHeaderQuery] = useState('');

  useEffect(() => {
    if (window.localStorage.getItem('coldreach-sidebar') === 'collapsed') {
      setCollapsed(true);
    }
  }, []);

  // Lock background scrolling and allow Escape to close the mobile drawer.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeydown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeydown);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!isLoading && (isError || !session)) {
      router.replace('/login');
    }
  }, [isLoading, isError, session, router]);

  if (isLoading || !session) {
    return (
      <div className="auth-canvas flex min-h-screen items-center justify-center text-sm text-muted-foreground">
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
    const message = res.devToken ? `${res.message} Dev token: ${res.devToken}` : res.message;
    setVerificationMessage(message);
    toast(res.message, 'success');
  };

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem('coldreach-sidebar', next ? 'collapsed' : 'expanded');
      return next;
    });
  };

  const submitHeaderSearch = (event: FormEvent) => {
    event.preventDefault();
    const query = headerQuery.trim();
    router.push(query ? `/leads?q=${encodeURIComponent(query)}` : '/leads');
  };

  const notificationCount =
    (pendingInvitations?.length ?? 0) + (session.user.emailVerifiedAt ? 0 : 1);

  const initials = (session.user.name ?? session.user.email).slice(0, 2).toUpperCase();

  const isPlatformAdmin = Boolean(session.user.isPlatformAdmin);
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const showAdminNav = isPlatformAdmin && isAdminRoute;
  const activeNavGroups = showAdminNav ? adminNavGroups : navGroups;

  const renderNavLink = (item: NavItem, compact: boolean) => {
    const Icon = item.icon;
    const isActive = item.matchPrefix
      ? pathname.startsWith(item.matchPrefix)
      : pathname === item.href;

    const link = (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileMenuOpen(false)}
        aria-current={isActive ? 'page' : undefined}
        title={compact ? item.label : undefined}
        className={cn(
          'group/nav relative flex h-10 items-center rounded-xl text-sm transition-colors duration-150',
          compact ? 'justify-center px-2' : 'gap-3 px-3',
          isActive
            ? 'bg-sidebar-active font-semibold text-accent'
            : 'font-medium text-sidebar-muted hover:bg-sidebar-active/60 hover:text-sidebar-foreground',
        )}
      >
        {isActive && !compact && (
          <span className="grad-primary absolute top-1/2 left-0 h-5 w-1 -translate-y-1/2 rounded-r-full" />
        )}
        <Icon
          className={cn(
            'h-4 w-4 shrink-0 transition-colors',
            isActive ? 'text-accent' : 'text-sidebar-muted group-hover/nav:text-accent',
          )}
        />
        {!compact && <span className="truncate">{item.label}</span>}
      </Link>
    );

    if (!compact) return link;
    return (
      <Tooltip key={item.href} label={item.label} side="right" className="w-full">
        {link}
      </Tooltip>
    );
  };

  const userMenu = (
    <>
      <div className="px-2.5 py-2">
        <p className="truncate text-sm font-medium text-foreground">
          {session.user.name || 'ColdReach User'}
        </p>
        <p className="truncate text-xs text-muted-foreground">{session.user.email}</p>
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
      <DropdownItem danger onClick={() => void handleLogout()}>
        <LogOut className="h-4 w-4" />
        Sign out
      </DropdownItem>
    </>
  );

  const brand = (compact: boolean) => (
    <Link
      href="/dashboard"
      className={cn(
        'flex min-w-0 items-center gap-2.5 rounded-xl px-3 py-1 transition-opacity hover:opacity-90',
        compact && 'justify-center px-0',
      )}
      onClick={() => setMobileMenuOpen(false)}
    >
      <span className="grad-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-[0_10px_22px_-14px_rgb(79_70_229_/_0.9)]">
        CR
      </span>
      {!compact && (
        <span className="truncate text-[15px] font-semibold tracking-tight text-sidebar-foreground">
          ColdReach
        </span>
      )}
    </Link>
  );

  const sidebarContent = (compact: boolean) => (
    <div className="flex h-full flex-col px-3 pb-3">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-sidebar-border',
          compact ? 'justify-center' : 'gap-2',
        )}
      >
        {brand(compact)}
        {!compact && (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-pressed={collapsed}
            className="ml-auto hidden h-8 w-8 items-center justify-center rounded-lg text-sidebar-muted transition-colors hover:bg-sidebar-active hover:text-accent lg:inline-flex"
          >
            <PanelLeft
              className={cn(
                'h-4 w-4 shrink-0 transition-transform duration-200',
                collapsed && 'rotate-180',
              )}
            />
          </button>
        )}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="ml-auto rounded-lg p-1.5 text-sidebar-muted transition-colors hover:bg-sidebar-active hover:text-accent lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex min-h-0 flex-1 flex-col">
        {compact && (
          <div className="shrink-0 pb-3">
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-pressed={collapsed}
              className="mx-auto hidden h-9 w-9 items-center justify-center rounded-lg text-sidebar-muted transition-colors hover:bg-sidebar-active hover:text-accent lg:flex"
            >
              <PanelLeft className="h-4 w-4 shrink-0 rotate-180 transition-transform duration-200" />
            </button>
          </div>
        )}
        {!compact && (
          <div className="shrink-0 pb-4">
            <WorkspaceSwitcher
              workspaces={session.workspaces}
              activeWorkspaceId={session.activeWorkspaceId}
            />
          </div>
        )}

        <nav
          className={cn(
            'min-h-0 flex-1',
            compact ? 'space-y-4 overflow-visible' : 'space-y-6 overflow-y-auto',
          )}
          aria-label="Primary navigation"
        >
          {activeNavGroups.map((group) => (
            <div key={group.label} className="space-y-1.5">
              {!compact && (
                <p className="px-3 text-[10px] leading-4 font-semibold tracking-[0.16em] text-sidebar-muted/70 uppercase">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => renderNavLink(item, compact))}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="mt-3 shrink-0 space-y-1 border-t border-sidebar-border pt-3">
        {!compact && (
          <p className="px-3 pb-1 text-[10px] leading-4 font-semibold tracking-[0.16em] text-sidebar-muted/70 uppercase">
            {showAdminNav ? 'Application' : 'Workspace'}
          </p>
        )}
        <nav
          className="space-y-0.5"
          aria-label={showAdminNav ? 'Application navigation' : 'Workspace navigation'}
        >
          {showAdminNav ? (
            renderNavLink(
              { label: 'Back to app', href: '/dashboard', icon: LayoutDashboard },
              compact,
            )
          ) : (
            <>
              {workspaceNav.map((item) => renderNavLink(item, compact))}
              {isPlatformAdmin &&
                renderNavLink(
                  { label: 'Admin', href: '/admin/dashboard', icon: ShieldCheck },
                  compact,
                )}
            </>
          )}
        </nav>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside
        className={cn(
          'hidden shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 ease-out lg:block',
          collapsed ? 'w-[4.75rem]' : 'w-[16.5rem]',
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(collapsed)}</div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="motion-fade absolute inset-0 bg-foreground/45"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="motion-drawer absolute inset-y-0 left-0 w-[17rem] max-w-[85vw] border-r border-sidebar-border bg-sidebar shadow-pop"
          >
            {sidebarContent(false)}
          </aside>
        </div>
      )}

      <div className="app-canvas flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-surface/85 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation"
                className="rounded-xl border border-border bg-surface p-2 text-muted-foreground transition-colors hover:bg-accent-soft hover:text-accent lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <Breadcrumb items={breadcrumbsFor(pathname)} />
            </div>

            <div className="flex items-center gap-2">
              <form onSubmit={submitHeaderSearch} className="relative hidden md:block">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={headerQuery}
                  onChange={(event) => setHeaderQuery(event.target.value)}
                  placeholder="Search leads"
                  aria-label="Search leads"
                  className="h-9 w-44 rounded-xl border border-border bg-surface-muted pr-3 pl-9 text-sm text-foreground transition-colors placeholder:text-muted-foreground hover:border-accent/30 focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent/20 focus:outline-none lg:w-64"
                />
              </form>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:bg-accent-soft hover:text-accent"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <Dropdown
                trigger={
                  <button
                    type="button"
                    aria-label="Help and support"
                    className="hidden h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:bg-accent-soft hover:text-accent sm:inline-flex"
                  >
                    <CircleHelp className="h-4 w-4" />
                  </button>
                }
              >
                <div className="px-2.5 py-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Help
                </div>
                <DropdownItem onClick={() => router.push('/settings')}>
                  <Settings className="h-4 w-4" />
                  Settings
                </DropdownItem>
                <DropdownItem onClick={() => router.push('/settings/account')}>
                  <UserCog className="h-4 w-4" />
                  Account and security
                </DropdownItem>
                <DropdownItem onClick={() => router.push('/billing')}>
                  <CreditCard className="h-4 w-4" />
                  Billing and plans
                </DropdownItem>
              </Dropdown>

              <Dropdown
                trigger={
                  <button
                    type="button"
                    aria-label="Notifications"
                    className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:bg-accent-soft hover:text-accent"
                  >
                    <Bell className="h-4 w-4" />
                    {notificationCount > 0 && (
                      <span className="grad-primary absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white">
                        {notificationCount}
                      </span>
                    )}
                  </button>
                }
              >
                <div className="px-2.5 py-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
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
                        <MailWarning className="h-4 w-4 text-warning" />
                        <span>Verify your email address</span>
                      </DropdownItem>
                    )}
                    {(pendingInvitations ?? []).map((inv) => (
                      <DropdownItem key={inv.id} onClick={() => router.push('/settings/account')}>
                        <Users className="h-4 w-4 text-accent" />
                        <span className="truncate">Invite to {inv.workspaceName}</span>
                      </DropdownItem>
                    ))}
                  </>
                )}
              </Dropdown>

              <Dropdown
                trigger={
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-1.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-accent/30 hover:bg-surface-muted"
                  >
                    <span className="grad-primary flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold text-white">
                      {initials}
                    </span>
                    <span className="hidden max-w-[140px] truncate sm:inline">
                      {session.user.name || session.user.email}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                }
              >
                {userMenu}
              </Dropdown>
            </div>
          </div>
        </header>

        {!session.user.emailVerifiedAt && (
          <div className="border-b border-amber-500/25 bg-amber-400/12 px-4 py-2.5 text-xs text-amber-900 sm:px-6 dark:text-amber-100">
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
                  className="font-medium underline hover:no-underline disabled:opacity-60"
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

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
