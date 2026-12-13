export const DISCOVERY_CATEGORIES = [
  'digital-marketing',
  'recruitment',
  'real-estate',
  'healthcare',
  'e-commerce',
  'saas',
  'logistics',
  'consulting',
  'construction',
  'education',
  'manufacturing',
  'custom',
] as const;

export const DISCOVERY_REVIEW_STATUSES = ['NEW', 'REVIEWED', 'IGNORED'] as const;

export type DiscoveryCategory = (typeof DISCOVERY_CATEGORIES)[number];
export type DiscoveryJobStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
export type DiscoveryReviewStatus = 'NEW' | 'REVIEWED' | 'IGNORED';

export interface DiscoveryLocation {
  region?: string;
  city?: string;
  postalCode?: string;
  customArea?: string;
}

export interface StartDiscoveryRequest {
  countries: string[];
  locations?: Record<string, DiscoveryLocation>;
  categories: DiscoveryCategory[];
  currentLocation: string | null;
  keywords?: string[];
  resultLimit: number;
  minimumScore: number;
  websiteRequired: boolean;
  publicEmailRequired: boolean;
  excludePreviouslyDiscovered: boolean;
  excludeExistingLeads: boolean;
}

export interface DiscoveryJobItem {
  id: string;
  status: DiscoveryJobStatus;
  countries: string[];
  locations: Record<string, DiscoveryLocation>;
  categories: DiscoveryCategory[];
  progress: number;
  totalCountries: number;
  completedCountries: number;
  businessesFound: number;
  newLeadsSaved: number;
  duplicatesSkipped: number;
  publicContactDetailsFound: number;
  enrichmentSuccesses: number;
  verificationResults: number;
  failedRequests: number;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface DiscoveryResultItem {
  id: string;
  jobId: string | null;
  name: string;
  countryCode: string;
  countryName: string;
  region: string | null;
  city: string | null;
  postalCode: string | null;
  address: string | null;
  category: string;
  website: string | null;
  email: string | null;
  phone: string | null;
  score: number;
  reviewStatus: DiscoveryReviewStatus;
  source: string;
  sourceId: string;
  leadId: string | null;
  firstFoundAt: string;
  lastFoundAt: string;
}

export interface DiscoveryResultsQuery {
  jobId?: string;
  country?: string;
  city?: string;
  category?: string;
  minimumScore?: number;
  website?: 'any' | 'yes' | 'no';
  email?: 'any' | 'yes' | 'no';
  reviewStatus?: DiscoveryReviewStatus;
  page: number;
  pageSize: number;
}

export interface DiscoveryResultsPage {
  data: DiscoveryResultItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface DiscoveryJobPayload {
  discoveryJobId: string;
}
