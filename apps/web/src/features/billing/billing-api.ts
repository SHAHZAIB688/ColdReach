import type {
  CancelSubscriptionRequest,
  CreateCheckoutRequest,
  CreateCheckoutResponse,
  CreatePortalResponse,
  UpdateSubscriptionRequest,
  WorkspaceBillingOverview,
  WorkspaceSubscriptionItem,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export const billingApi = {
  getOverview: (workspaceId: string) =>
    apiFetch<WorkspaceBillingOverview>(`workspaces/${workspaceId}/billing`),

  createCheckout: (workspaceId: string, input: CreateCheckoutRequest) =>
    apiFetch<CreateCheckoutResponse>(`workspaces/${workspaceId}/billing/checkout`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  createPortal: (workspaceId: string) =>
    apiFetch<CreatePortalResponse>(`workspaces/${workspaceId}/billing/portal`, {
      method: 'POST',
    }),

  updateSubscription: (workspaceId: string, input: UpdateSubscriptionRequest) =>
    apiFetch<WorkspaceSubscriptionItem>(
      `workspaces/${workspaceId}/billing/subscription`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    ),

  cancelSubscription: (workspaceId: string, input: CancelSubscriptionRequest) =>
    apiFetch<WorkspaceSubscriptionItem>(`workspaces/${workspaceId}/billing/cancel`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
