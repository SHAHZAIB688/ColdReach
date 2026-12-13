import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui';
import { MarketingShell } from '@/components/marketing/marketing-shell';

export const metadata: Metadata = {
  title: 'How it works',
  description:
    'Import leads, check addresses, build a sequence, connect a mailbox, and review replies in ColdReach.',
  openGraph: {
    title: 'How ColdReach works',
    description: 'The path from an imported list to a tracked campaign.',
  },
};

const steps = [
  {
    title: 'Bring in prospects',
    body: 'Create leads one by one or import a CSV. ColdReach keeps the records you provide. It does not look them up from an external database.',
  },
  {
    title: 'Check contact details',
    body: 'Run verification to review syntax, domain, and mail-server signals. Missing fields stay empty. The status is a check result, not a delivery promise.',
  },
  {
    title: 'Organize lists',
    body: 'Put prospects into lead lists so a campaign has a clear audience.',
  },
  {
    title: 'Write the sequence',
    body: 'Add email steps, delays, and merge fields. Preview the message before anyone on the list receives it.',
  },
  {
    title: 'Connect and send',
    body: 'Attach Gmail, Microsoft, or SMTP. Launch when the schedule, window, and daily limit are what you want. Blocked addresses are skipped.',
  },
  {
    title: 'Read what comes back',
    body: 'Gmail and Microsoft replies can sync into the inbox. Analytics shows accepted sends, deliveries, replies, and bounces for the workspace.',
  },
];

export default function HowItWorksPage() {
  return (
    <MarketingShell>
      <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-accent uppercase">Workflow</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">How it works</h1>
        <p className="mt-4 text-base leading-7 text-muted-foreground">
          Six steps, in the order a workspace actually uses them.
        </p>
        <ol className="relative mt-10 space-y-8 border-l border-border pl-8">
          {steps.map((step, index) => (
            <li key={step.title} className="relative">
              <span className="absolute top-0 -left-[2.4rem] flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">
                {index + 1}
              </span>
              <h2 className="text-lg font-semibold tracking-tight">{step.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-10">
          <Link href="/signup">
            <Button>Start Free</Button>
          </Link>
        </div>
      </article>
    </MarketingShell>
  );
}
