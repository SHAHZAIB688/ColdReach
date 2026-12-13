export interface SampleOverviewMetrics {
  totalLeads: number;
  activeCampaigns: number;
  emailsSent: number;
  replies: number;
  bounceRate: number;
}

export interface SampleChartPoint {
  day: string;
  sent: number;
  replies: number;
}

export interface SampleActivityItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  type: 'campaign' | 'reply' | 'lead' | 'account';
}

export const SAMPLE_OVERVIEW_METRICS: SampleOverviewMetrics = {
  totalLeads: 2480,
  activeCampaigns: 4,
  emailsSent: 6840,
  replies: 312,
  bounceRate: 1.4,
};

export const SAMPLE_CAMPAIGN_ACTIVITY: SampleChartPoint[] = [
  { day: 'Mon', sent: 820, replies: 34 },
  { day: 'Tue', sent: 960, replies: 46 },
  { day: 'Wed', sent: 1120, replies: 58 },
  { day: 'Thu', sent: 1050, replies: 51 },
  { day: 'Fri', sent: 1190, replies: 62 },
  { day: 'Sat', sent: 840, replies: 31 },
  { day: 'Sun', sent: 860, replies: 30 },
];

export const SAMPLE_RECENT_ACTIVITY: SampleActivityItem[] = [
  {
    id: 'act-1',
    title: 'Reply received from Jordan Lee',
    detail: 'Q4 SaaS Founders Outreach · Positive interest',
    timestamp: '12m ago',
    type: 'reply',
  },
  {
    id: 'act-2',
    title: 'Sequence Step 2 completed',
    detail: '184 emails queued via alex@outbound.example',
    timestamp: '48m ago',
    type: 'campaign',
  },
  {
    id: 'act-3',
    title: 'Lead list imported',
    detail: 'Series A VP Sales (420 contacts)',
    timestamp: '2h ago',
    type: 'lead',
  },
  {
    id: 'act-4',
    title: 'Sending account warmup healthy',
    detail: 'growth@coldreach-demo.example · 99.1% deliverability',
    timestamp: '5h ago',
    type: 'account',
  },
];

export const SAMPLE_LEADS = [
  {
    id: 'lead-1',
    name: 'Jordan Lee',
    email: 'jordan@acme.example',
    company: 'Acme Cloud',
    title: 'VP of Revenue',
    status: 'REPLIED',
  },
  {
    id: 'lead-2',
    name: 'Priya Nair',
    email: 'priya@northstar.example',
    company: 'Northstar AI',
    title: 'Head of Growth',
    status: 'CONTACTED',
  },
  {
    id: 'lead-3',
    name: 'Marcus Vance',
    email: 'marcus@foundry.example',
    company: 'Foundry Labs',
    title: 'Co-Founder',
    status: 'NEW',
  },
  {
    id: 'lead-4',
    name: 'Elena Rostova',
    email: 'elena@vector.example',
    company: 'Vector Ops',
    title: 'Director of Sales',
    status: 'BOUNCED',
  },
] as const;

export const SAMPLE_LEAD_LISTS = [
  {
    id: 'list-1',
    name: 'Series A SaaS Founders',
    count: 1120,
    updatedAt: 'Today',
  },
  {
    id: 'list-2',
    name: 'US RevOps Leaders',
    count: 840,
    updatedAt: 'Yesterday',
  },
  {
    id: 'list-3',
    name: 'DevTools Engineering VPs',
    count: 520,
    updatedAt: '3 days ago',
  },
] as const;

export const SAMPLE_EMAIL_ACCOUNTS = [
  {
    id: 'acc-1',
    email: 'alex@outbound-demo.example',
    provider: 'GMAIL',
    dailyLimit: 50,
    sentToday: 38,
    status: 'ACTIVE',
  },
  {
    id: 'acc-2',
    email: 'growth@outbound-demo.example',
    provider: 'MICROSOFT',
    dailyLimit: 50,
    sentToday: 44,
    status: 'ACTIVE',
  },
  {
    id: 'acc-3',
    email: 'team@mail-demo.example',
    provider: 'SMTP',
    dailyLimit: 40,
    sentToday: 0,
    status: 'DISCONNECTED',
  },
] as const;

export const SAMPLE_CAMPAIGNS = [
  {
    id: 'camp-1',
    name: 'Q4 SaaS Founders Outreach',
    status: 'ACTIVE',
    leads: 840,
    sent: 2410,
    replies: 118,
  },
  {
    id: 'camp-2',
    name: 'RevOps Automation Sequence',
    status: 'ACTIVE',
    leads: 620,
    sent: 1890,
    replies: 84,
  },
  {
    id: 'camp-3',
    name: 'EU FinTech Decision Makers',
    status: 'PAUSED',
    leads: 410,
    sent: 1120,
    replies: 41,
  },
  {
    id: 'camp-4',
    name: 'Product-Led Growth Follow-up',
    status: 'DRAFT',
    leads: 300,
    sent: 0,
    replies: 0,
  },
] as const;

export const SAMPLE_INBOX_THREADS = [
  {
    id: 'thr-1',
    sender: 'Jordan Lee',
    email: 'jordan@acme.example',
    subject: 'Re: Quick question about Acme outbound workflow',
    snippet: 'Thanks for reaching out — happy to chat next Tuesday at 2pm ET.',
    time: '12m ago',
    status: 'OPEN',
  },
  {
    id: 'thr-2',
    sender: 'Priya Nair',
    email: 'priya@northstar.example',
    subject: 'Re: Scaling SDR sequences at Northstar',
    snippet: 'Can you send over a 2-minute overview and available time slots?',
    time: '1h ago',
    status: 'OPEN',
  },
  {
    id: 'thr-3',
    sender: 'Devon Brooks',
    email: 'devon@lattice-demo.example',
    subject: 'Re: Intro from ColdReach',
    snippet: 'Not a priority this quarter, check back in Q2.',
    time: '4h ago',
    status: 'CLOSED',
  },
] as const;
