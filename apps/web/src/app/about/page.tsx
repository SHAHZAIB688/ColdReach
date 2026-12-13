import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui';
import { MarketingShell } from '@/components/marketing/marketing-shell';

export const metadata: Metadata = {
  title: 'About',
  description:
    'ColdReach is a multi-tenant workspace for lead records and sequenced email from accounts you connect.',
  openGraph: {
    title: 'About ColdReach',
    description: 'What ColdReach is for, and what it does not claim.',
  },
};

export default function AboutPage() {
  return (
    <MarketingShell>
      <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-accent uppercase">About</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">About ColdReach</h1>
        <div className="mt-6 space-y-4 text-sm leading-7 text-muted-foreground">
          <p>
            ColdReach is a workspace for teams that already know who they want to contact.
            You store leads, group them, connect a mailbox, and send a sequence you wrote.
          </p>
          <p>
            The product is multi-tenant. A person can belong to more than one workspace, and
            each workspace keeps its own leads, campaigns, and sending accounts.
          </p>
          <p>
            This site does not list a founding story, customer count, or certifications,
            because those are not published facts of the product. Security claims are limited
            to what the app does: encrypted mailbox credentials, workspace access checks, and
            suppression before send.
          </p>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/features">
            <Button variant="secondary">View features</Button>
          </Link>
          <Link href="/signup">
            <Button>Start Free</Button>
          </Link>
        </div>
      </article>
    </MarketingShell>
  );
}
