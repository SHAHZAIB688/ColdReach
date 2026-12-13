import {
  BarChart3,
  Inbox,
  ListFilter,
  Mail,
  MailCheck,
  Send,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';

import { Card } from '@/components/ui';

export interface MarketingFeature {
  title: string;
  description: string;
  icon: LucideIcon;
}

export const marketingFeatures: MarketingFeature[] = [
  {
    title: 'Lead records',
    description:
      'Add prospects yourself or import a CSV. Search, filter, tag, and update status inside the workspace. ColdReach does not search external databases for you.',
    icon: Users,
  },
  {
    title: 'Lead lists',
    description:
      'Group contacts into lists and use a list as the audience for a campaign.',
    icon: ListFilter,
  },
  {
    title: 'Email verification',
    description:
      'Check syntax, domain, and mail-server records, and flag disposable or role addresses. A check does not prove the mailbox exists or that a message will be delivered.',
    icon: MailCheck,
  },
  {
    title: 'Email accounts',
    description:
      'Connect Gmail, Microsoft, or SMTP. Stored credentials are encrypted at rest and are not shown back to the browser.',
    icon: Mail,
  },
  {
    title: 'Campaign sending',
    description:
      'Launch a campaign on a schedule, with sending windows and daily limits. Suppression, unsubscribe, and invalid-address checks run before a message is sent.',
    icon: Send,
  },
  {
    title: 'Email sequences',
    description:
      'Write multiple steps with delays, merge fields, a preview, and an optional test send from a connected account.',
    icon: ShieldCheck,
  },
  {
    title: 'Reply inbox',
    description:
      'Sync replies from connected Gmail and Microsoft accounts into one inbox. SMTP accounts are for sending; reply sync is not provided for SMTP.',
    icon: Inbox,
  },
  {
    title: 'Campaign analytics',
    description:
      'Review provider-accepted sends, confirmed deliveries, replies, and bounces by campaign and account. The product does not treat a tracking pixel as proof that someone read an email.',
    icon: BarChart3,
  },
];

export function FeatureGrid() {
  return (
    <div className="m-features">
      {marketingFeatures.map((feature) => {
        const Icon = feature.icon;
        return (
        <Card
          key={feature.title}
          className="m-card-hover border-border bg-surface p-5"
        >
          <span
            className="flex h-12 w-12 items-center justify-center rounded-2xl text-white"
            style={{ backgroundImage: 'linear-gradient(135deg,#4F46E5,#06B6D4)' }}
          >
            <Icon className="h-5 w-5" />
          </span>
            <h3 className="mt-4 text-base font-semibold tracking-tight">{feature.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{feature.description}</p>
          </Card>
        );
      })}
    </div>
  );
}
