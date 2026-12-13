import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui';
import { FeatureGrid } from '@/components/marketing/feature-list';
import { MarketingShell } from '@/components/marketing/marketing-shell';

export const metadata: Metadata = {
  title: 'Features',
  description:
    'Lead records, lists, email checks, connected mailboxes, sequences, reply inbox, and campaign analytics in ColdReach.',
  openGraph: {
    title: 'ColdReach features',
    description: 'What the ColdReach workspace includes today.',
  },
};

export default function FeaturesPage() {
  return (
    <MarketingShell>
      <article className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-accent uppercase">Product</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight">
          The tools inside a ColdReach workspace
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
          These are the workflows you can use after you sign in. Automated lead discovery
          from outside data providers is not part of the product.
        </p>
        <div className="mt-10">
          <FeatureGrid />
        </div>
        <div className="mt-10">
          <Link href="/signup">
            <Button>Start Free</Button>
          </Link>
        </div>
      </article>
    </MarketingShell>
  );
}
