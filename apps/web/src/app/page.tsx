import type { Metadata } from 'next';

import { HomePage } from '@/components/marketing/home-page';
import { MarketingShell } from '@/components/marketing/marketing-shell';

export const metadata: Metadata = {
  title: { absolute: 'ColdReach' },
  description:
    'Organize business leads and send sequenced email from Gmail, Microsoft, or SMTP. You import the contacts. ColdReach runs the workspace.',
  openGraph: {
    title: 'ColdReach',
    description:
      'Organize business leads and send sequenced email from the accounts you connect.',
    type: 'website',
  },
};

export default function Page() {
  return (
    <MarketingShell>
      <HomePage />
    </MarketingShell>
  );
}
