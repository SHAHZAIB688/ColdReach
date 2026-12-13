import {
  BarChart3,
  Mail,
  MailCheck,
  PenLine,
  Send,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui';
import {
  AccountPreview,
  AnalyticsPreview,
  DemoDashboardPreview,
  LeadTablePreview,
  SequencePreview,
} from './product-preview';

const features: Array<{
  title: string;
  description: string;
  icon: LucideIcon;
  preview: string;
  washClass: string;
}> = [
  {
    title: 'Lead management',
    description: 'Add people one by one or import a CSV, then search, tag, and filter them.',
    icon: Users,
    preview: 'Avery Cole · Northwind · New',
    washClass: 'm-wash-indigo',
  },
  {
    title: 'Email account integration',
    description: 'Connect Gmail, Microsoft, or SMTP. Stored credentials are encrypted.',
    icon: Mail,
    preview: 'Gmail connected · SMTP encrypted',
    washClass: 'm-wash-cyan',
  },
  {
    title: 'Campaign automation',
    description: 'Launch a sequence on a schedule, with a sending window and a daily limit.',
    icon: Send,
    preview: 'Weekdays · 8:00–18:00 · 50/day',
    washClass: 'm-wash-violet',
  },
  {
    title: 'Email verification',
    description: 'Check syntax, domain, and mail-server records. This does not prove delivery.',
    icon: MailCheck,
    preview: 'Syntax · MX · role address',
    washClass: 'm-wash-blue',
  },
  {
    title: 'Personalized sequences',
    description: 'Write steps with delays and merge fields, then preview before you send.',
    icon: PenLine,
    preview: 'Hi {{firstName}} · wait 3 days',
    washClass: 'm-wash-amber',
  },
  {
    title: 'Campaign analytics',
    description: 'Review accepted sends, replies, and bounces. Opens are not treated as reads.',
    icon: BarChart3,
    preview: 'Accepted 640 · replies 27',
    washClass: 'm-wash-cyan-strong',
  },
];

const steps = [
  {
    n: '01',
    title: 'Discover leads',
    body: 'Add or import the prospects you already have. ColdReach does not search outside databases.',
  },
  {
    n: '02',
    title: 'Organize prospects',
    body: 'Group contacts into lead lists so each campaign has a clear audience.',
  },
  {
    n: '03',
    title: 'Create campaigns',
    body: 'Write your own steps, subjects, and delays, then preview the message.',
  },
  {
    n: '04',
    title: 'Connect your email',
    body: 'Attach Gmail, Microsoft, or SMTP and send inside your schedule.',
  },
  {
    n: '05',
    title: 'Track performance',
    body: 'Read Gmail and Microsoft replies in the inbox, and review send analytics.',
  },
];

const showcases = [
  {
    eyebrow: 'Leads',
    title: 'A table you can actually scan',
    body: 'Names, companies, and status live in the same workspace as your lists.',
    tintClass: 'm-tint-indigo',
    visual: <LeadTablePreview />,
  },
  {
    eyebrow: 'Campaigns',
    title: 'Steps, not a blank editor',
    body: 'Each sequence step keeps its delay next to the message you wrote.',
    tintClass: 'm-tint-violet',
    visual: <SequencePreview />,
  },
  {
    eyebrow: 'Accounts',
    title: 'The mailbox stays yours',
    body: 'Gmail, Microsoft, and SMTP connect inside the workspace. Secrets are encrypted.',
    tintClass: 'm-tint-cyan',
    visual: <AccountPreview />,
  },
  {
    eyebrow: 'Analytics',
    title: 'Sends, replies, and bounces',
    body: 'The dashboard reports provider acceptance and replies. It does not invent open rates.',
    tintClass: 'm-tint-amber',
    visual: <AnalyticsPreview />,
  },
];

export function HomePage() {
  return (
    <>
      <section className="m-hero-bg relative overflow-hidden border-b border-border">
        <div className="m-orb top-[-4rem] left-[-3rem] h-56 w-56 bg-[#C4B5FD]/70 dark:opacity-45" />
        <div className="m-orb top-24 right-[-2rem] h-64 w-64 bg-[#67E8F9]/50 dark:opacity-45" />
        <div className="m-orb bottom-0 left-1/3 h-40 w-40 bg-[#FDBA74]/40 dark:opacity-40" />
        <div className="m-wrap relative m-hero py-14 sm:py-16 lg:py-20">
          <div className="min-w-0">
            <p className="inline-flex rounded-full border border-[#C7D2FE] bg-surface/80 px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-accent uppercase dark:border-accent/40">
              Smarter outreach starts here
            </p>
            <h1 className="m-display mt-4 max-w-xl font-semibold text-foreground">
              Find <span className="m-grad-text">better leads.</span> Start{' '}
              <span className="m-grad-text">meaningful conversations.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
              Discover relevant business prospects, organize your leads, and automate
              personalized outreach — all from one powerful platform.
            </p>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              You add or import those prospects. ColdReach does not search outside databases.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link href="/signup" className="sm:w-auto">
                <Button size="lg" className="m-cta w-full sm:w-auto">
                  Start Free
                </Button>
              </Link>
              <Link href="/features">
                <Button size="lg" variant="secondary" className="w-full bg-surface sm:w-auto">
                  Explore Features
                </Button>
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Simple setup · Connected email accounts · Campaign insights
            </p>
          </div>
          <DemoDashboardPreview />
        </div>
      </section>

      <section className="bg-background py-16 sm:py-20">
        <div className="m-wrap">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight text-foreground">
              Everything you need to build better outreach
            </h2>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              From the prospects you add to the campaigns you send, the workspace keeps the
              work in one place.
            </p>
          </div>
          <div className="m-features mt-8">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className="m-card-hover flex h-full min-w-0 flex-col rounded-3xl border border-border bg-surface p-5 shadow-card"
                >
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-md"
                    style={{ backgroundImage: 'linear-gradient(135deg,#4F46E5,#06B6D4)' }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight text-foreground">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.description}</p>
                  <p
                    className={`mt-4 rounded-xl px-3 py-2 text-xs font-medium text-accent ${feature.washClass}`}
                  >
                    {feature.preview}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="m-steps-bg py-16 sm:py-20">
        <div className="m-wrap">
          <h2 className="text-3xl font-semibold tracking-tight text-foreground">How it works</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Five steps that match the signed-in product. Automated lead search is not one of them.
          </p>
          <ol className="m-steps mt-8">
            {steps.map((step) => (
              <li
                key={step.n}
                className="min-w-0 rounded-3xl border border-border bg-surface p-4 shadow-card"
              >
                <span className="m-grad-text text-sm font-semibold">{step.n}</span>
                <h3 className="mt-2 text-base font-semibold text-foreground">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {showcases.map((block) => (
        <section key={block.title} className={`${block.tintClass} py-14 sm:py-16`}>
          <div className="m-wrap m-showcase">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-[0.14em] text-accent uppercase">
                {block.eyebrow}
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {block.title}
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{block.body}</p>
            </div>
            <div className="min-w-0">{block.visual}</div>
          </div>
        </section>
      ))}

      <section className="relative overflow-hidden bg-[linear-gradient(135deg,#4F46E5,#7C3AED_55%,#0891B2)] py-16 text-white">
        <div className="m-orb top-[-3rem] right-10 h-40 w-40 bg-white/20" />
        <div className="m-wrap relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <h2 className="text-3xl font-semibold tracking-tight">Ready to make your outreach smarter?</h2>
            <p className="mt-3 text-sm leading-6 text-white/85">
              Bring your leads, campaigns, and email workflow together with ColdReach.
            </p>
          </div>
          <Link href="/signup">
            <Button size="lg" variant="secondary" className="bg-white text-[#4F46E5]">
              Get Started Free
            </Button>
          </Link>
        </div>
      </section>
    </>
  );
}
