export type PlanId = 'free' | 'starter' | 'pro' | 'business';

export type SubscriptionStatus =
  | 'TRIALING'
  | 'ACTIVE'
  | 'PAST_DUE'
  | 'CANCELED'
  | 'INCOMPLETE'
  | 'PAUSED';

export interface PlanLimits {
  teamMembers: number;
  leads: number;
  emailAccounts: number;
  activeCampaigns: number;
  monthlyEmails: number;
  verificationCredits: number;
}

export interface PlanDefinition {
  id: PlanId;
  name: string;
  description: string;
  monthlyPriceCents: number;
  limits: PlanLimits;
}

export const PLAN_CATALOG: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free',
    description: 'Explore ColdReach with core workspace and lead tools.',
    monthlyPriceCents: 0,
    limits: {
      teamMembers: 2,
      leads: 250,
      emailAccounts: 1,
      activeCampaigns: 1,
      monthlyEmails: 500,
      verificationCredits: 100,
    },
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    description: 'For solo founders and small outbound teams.',
    monthlyPriceCents: 3900,
    limits: {
      teamMembers: 5,
      leads: 2500,
      emailAccounts: 3,
      activeCampaigns: 5,
      monthlyEmails: 5000,
      verificationCredits: 1000,
    },
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    description: 'For growing B2B revenue teams scaling multi-inbox sequences.',
    monthlyPriceCents: 9900,
    limits: {
      teamMembers: 15,
      leads: 25000,
      emailAccounts: 15,
      activeCampaigns: 25,
      monthlyEmails: 50000,
      verificationCredits: 10000,
    },
  },
  business: {
    id: 'business',
    name: 'Business',
    description: 'For agencies and high-volume outbound organizations.',
    monthlyPriceCents: 24900,
    limits: {
      teamMembers: 50,
      leads: 100000,
      emailAccounts: 50,
      activeCampaigns: 100,
      monthlyEmails: 250000,
      verificationCredits: 50000,
    },
  },
};

export interface WorkspaceUsageSnapshot {
  teamMembers: number;
  leads: number;
  emailAccounts: number;
  activeCampaigns: number;
  monthlyEmails: number;
  verificationCredits: number;
}

export interface WorkspaceSubscriptionItem {
  id: string | null;
  workspaceId: string;
  provider: string;
  planId: PlanId;
  status: SubscriptionStatus;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface InvoiceItem {
  id: string;
  provider: string;
  providerInvoiceId: string;
  amountCents: number;
  currency: string;
  status: string;
  hostedInvoiceUrl: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  issuedAt: string;
}

export interface WorkspaceBillingOverview {
  subscription: WorkspaceSubscriptionItem;
  currentPlan: PlanDefinition;
  usage: WorkspaceUsageSnapshot;
  plans: PlanDefinition[];
  invoices: InvoiceItem[];
}

export interface CreateCheckoutRequest {
  planId: Exclude<PlanId, 'free'>;
  successUrl?: string | undefined;
  cancelUrl?: string | undefined;
}

export interface CreateCheckoutResponse {
  checkoutUrl: string;
  sessionId: string;
}

export interface CreatePortalResponse {
  portalUrl: string;
}

export interface UpdateSubscriptionRequest {
  planId: PlanId;
}

export interface CancelSubscriptionRequest {
  immediate?: boolean | undefined;
}
