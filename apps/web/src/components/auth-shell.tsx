'use client';

import { Eye, EyeOff, Inbox, Send, ShieldCheck, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useState, type InputHTMLAttributes, type ReactNode } from 'react';

import { Input } from '@/components/ui';
import { cn } from '@/lib/utils';

const highlights = [
  {
    icon: Sparkles,
    title: 'AI-personalized outreach',
    description: 'Generate sequences that read like you wrote them by hand.',
  },
  {
    icon: ShieldCheck,
    title: 'Deliverability safeguards',
    description: 'Verification and warm-up keep your domain in the inbox.',
  },
  {
    icon: Inbox,
    title: 'One unified inbox',
    description: 'Every reply, follow-up and thread in a single workspace.',
  },
];

function BrandPanel() {
  return (
    <aside className="relative hidden w-1/2 overflow-hidden border-r border-border bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
      <div
        aria-hidden
        className="grad-soft pointer-events-none absolute -top-24 -left-20 h-80 w-80 rounded-full blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 bottom-[-6rem] h-96 w-96 rounded-full bg-[radial-gradient(circle_at_center,rgb(207_250_254_/_0.85),transparent_68%)] blur-2xl"
      />

      <div className="relative flex items-center gap-3">
        <span className="grad-primary flex h-10 w-10 items-center justify-center rounded-xl text-accent-foreground shadow-[0_14px_30px_-16px_rgb(79_70_229_/_0.9)]">
          <Send className="h-5 w-5" />
        </span>
        <span className="text-lg font-semibold tracking-tight text-foreground">
          ColdReach
        </span>
      </div>

      <div className="relative space-y-8">
        <div className="space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/20 bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
            <Sparkles className="h-3.5 w-3.5" />
            Cold outreach, warmed up
          </span>
          <h2 className="max-w-md text-3xl leading-tight font-semibold tracking-tight text-foreground xl:text-4xl">
            Turn cold prospects into{' '}
            <span className="text-gradient">warm conversations</span>.
          </h2>
          <p className="max-w-md text-sm leading-6 text-muted-foreground">
            ColdReach finds verified leads, personalizes every message, and protects
            your sender reputation — all from one place.
          </p>
        </div>

        <ul className="space-y-4">
          {highlights.map((item) => (
            <li key={item.title} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-accent">
                <item.icon className="h-4.5 w-4.5" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-foreground">{item.title}</p>
                <p className="text-sm leading-5 text-muted-foreground">
                  {item.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative text-xs text-muted-foreground">
        Trusted by teams sending millions of personalized emails every month.
      </p>
    </aside>
  );
}

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-canvas flex min-h-screen w-full flex-col lg:flex-row">
      <BrandPanel />
      <section className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:py-12">
        <div className="w-full max-w-md">
          <Link
            href="/"
            className="mb-6 inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground lg:hidden"
          >
            <span className="grad-primary flex h-8 w-8 items-center justify-center rounded-lg text-accent-foreground">
              <Send className="h-4 w-4" />
            </span>
            ColdReach
          </Link>
          {children}
        </div>
      </section>
    </main>
  );
}

export function AuthHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-1.5">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
      <p className="text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}

export function PasswordInput({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? 'text' : 'password'}
        className={cn('pr-10', className)}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
