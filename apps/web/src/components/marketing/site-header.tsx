'use client';

import { Menu, Moon, Sun, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useTheme } from '@/app/providers';
import { Button } from '@/components/ui';
import { useSession } from '@/features/auth/use-auth';
import { cn } from '@/lib/utils';

const links = [
  { href: '/features', label: 'Features' },
  { href: '/how-it-works', label: 'How It Works' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/about', label: 'About' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { data: session, isLoading } = useSession();
  const { theme, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const signedIn = Boolean(session);
  const appHref = session && session.workspaces.length === 0 ? '/workspaces/new' : '/dashboard';

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 1024) setOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/85 shadow-[0_8px_30px_rgb(79_70_229_/_0.06)] backdrop-blur-md">
      <div className="m-wrap m-bar flex h-16 items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 text-foreground">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#4F46E5,#7C3AED)] text-xs font-bold text-white shadow-md">
            CR
          </span>
          <span className="text-[15px] font-semibold tracking-tight">ColdReach</span>
        </Link>

        <nav aria-label="Primary" className="m-desktop-nav items-center gap-1">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'rounded-full px-3.5 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-accent-soft text-accent'
                    : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground',
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="m-desktop-actions items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:bg-accent-soft hover:text-accent"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {isLoading ? (
            <span className="h-9 w-28 rounded-lg bg-surface-muted" aria-hidden="true" />
          ) : signedIn ? (
            <Link href={appHref}>
              <Button className="m-cta">Open dashboard</Button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" className="text-foreground">
                  Login
                </Button>
              </Link>
              <Link href="/signup">
                <Button className="m-cta">Get Started</Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="m-menu-btn h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-foreground"
          aria-expanded={open}
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <div className="m-mobile-panel motion-fade border-t border-border bg-surface">
          <nav aria-label="Mobile" className="m-wrap flex flex-col gap-1 py-4">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/contact"
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              Contact
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === 'dark' ? 'Light theme' : 'Dark theme'}
            </button>
            {signedIn ? (
              <Link href={appHref} onClick={() => setOpen(false)} className="mt-2">
                <Button className="m-cta w-full">Open dashboard</Button>
              </Link>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                <Link href="/login" onClick={() => setOpen(false)}>
                  <Button variant="secondary" className="w-full">
                    Login
                  </Button>
                </Link>
                <Link href="/signup" onClick={() => setOpen(false)}>
                  <Button className="m-cta w-full">Get Started</Button>
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
