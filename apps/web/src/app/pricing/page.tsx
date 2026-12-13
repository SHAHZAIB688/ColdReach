import type { Metadata } from 'next';
import Link from 'next/link';

import { MarketingShell } from '@/components/marketing/marketing-shell';
import { Badge, Button, Card } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'ColdReach plan names. Public prices and quotas are not published on this page.',
  openGraph: {
    title: 'ColdReach pricing',
    description: 'Plan placeholders. Dollar amounts are not listed here.',
  },
};

const plans = [
  {
    name: 'Free',
    detail: 'A workspace can start on the Free plan inside the app.',
    cta: 'Start Free',
    href: '/signup',
  },
  {
    name: 'Starter',
    detail: 'A paid Starter plan exists in workspace billing. The public price is not listed here.',
    cta: 'Create account',
    href: '/signup',
  },
  {
    name: 'Growth',
    detail:
      'The in-app catalog calls the next paid tier Pro. This page does not rename that tier or publish its price.',
    cta: 'Create account',
    href: '/signup',
  },
  {
    name: 'Enterprise',
    detail:
      'Larger commercial terms are not published. Use the contact page. Nothing on this form is delivered automatically.',
    cta: 'Contact',
    href: '/contact',
  },
];

const rows = [
  ['Lead import and manual entry', 'In the product'],
  ['Lists, sequences, and campaigns', 'In the product'],
  ['Gmail, Microsoft, and SMTP', 'In the product'],
  ['Reply inbox for Gmail and Microsoft', 'In the product'],
  ['Analytics for sends, replies, and bounces', 'In the product'],
  ['Automated external lead search', 'Not available'],
  ['Public price and quota table', 'Not published'],
];

const faqs = [
  {
    q: 'Why is there no monthly or yearly toggle?',
    a: 'Workspace billing stores a monthly amount in the plan catalog. There is no yearly price to switch to, so this page does not offer that toggle.',
  },
  {
    q: 'Where are the real limits?',
    a: 'After signup, open Billing in the workspace. That screen reads the configured plan catalog. This marketing page does not repeat those numbers as a public offer.',
  },
  {
    q: 'Does Free require a card?',
    a: 'Creating an account does not ask for a card. Changing to a paid plan happens later, from workspace billing, when Stripe is configured for that deployment.',
  },
];

export default function PricingPage() {
  return (
    <MarketingShell>
      <article className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-accent uppercase">Pricing</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight">
          Plans, without invented prices
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
          Names below match how people talk about the product. Dollar amounts and usage
          quotas are intentionally omitted until they are published as the commercial offer.
        </p>
        <div className="mt-4">
          <Badge variant="warning">Pricing placeholder</Badge>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => (
            <Card key={plan.name} className="flex flex-col p-5">
              <h2 className="text-lg font-semibold tracking-tight">{plan.name}</h2>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-muted-foreground">
                Price not published
              </p>
              <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">{plan.detail}</p>
              <Link href={plan.href} className="mt-5">
                <Button className="w-full" variant={plan.name === 'Free' ? 'primary' : 'secondary'}>
                  {plan.cta}
                </Button>
              </Link>
            </Card>
          ))}
        </div>

        <h2 className="mt-14 text-2xl font-semibold tracking-tight">What exists today</h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-border text-xs tracking-wide text-muted-foreground uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Capability</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([capability, status]) => (
                <tr key={capability} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">{capability}</td>
                  <td className="px-4 py-3 text-muted-foreground">{status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-14 text-2xl font-semibold tracking-tight">Pricing questions</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {faqs.map((item) => (
            <Card key={item.q} className="p-5">
              <h3 className="text-base font-semibold">{item.q}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.a}</p>
            </Card>
          ))}
        </div>
      </article>
    </MarketingShell>
  );
}
