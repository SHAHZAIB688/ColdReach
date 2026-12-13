import type { Metadata } from 'next';

import { ContactForm } from '@/components/marketing/contact-form';
import { MarketingShell } from '@/components/marketing/marketing-shell';
import { Card } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Contact',
  description:
    'Contact ColdReach. This deployment does not store public contact-form submissions.',
  openGraph: {
    title: 'Contact ColdReach',
    description: 'Send a note. The public form does not deliver messages on its own.',
  },
};

export default function ContactPage() {
  return (
    <MarketingShell>
      <article className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-accent uppercase">Contact</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight">Contact us</h1>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            Account questions are handled after you sign in, from workspace settings. The
            form on this page checks what you typed and then shows it back to you. It does
            not email anyone.
          </p>
        </div>
        <Card className="p-6">
          <ContactForm />
        </Card>
      </article>
    </MarketingShell>
  );
}
