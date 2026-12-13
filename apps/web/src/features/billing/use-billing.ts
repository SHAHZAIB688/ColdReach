'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CancelSubscriptionRequest,
  CreateCheckoutRequest,
  UpdateSubscriptionRequest,
} from '@coldreach/shared';

import { billingApi } from './billing-api';

export function useBillingOverview(workspaceId: string | null) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'billing'],
    queryFn: () => billingApi.getOverview(workspaceId!),
    enabled: Boolean(workspaceId),
  });
}

export function useCreateCheckout(workspaceId: string | null) {
  return useMutation({
    mutationFn: (input: CreateCheckoutRequest) =>
      billingApi.createCheckout(workspaceId!, input),
  });
}

export function useCreateBillingPortal(workspaceId: string | null) {
  return useMutation({
    mutationFn: () => billingApi.createPortal(workspaceId!),
  });
}

export function useUpdateSubscription(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateSubscriptionRequest) =>
      billingApi.updateSubscription(workspaceId!, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'billing'],
      });
    },
  });
}

export function useCancelSubscription(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CancelSubscriptionRequest) =>
      billingApi.cancelSubscription(workspaceId!, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'billing'],
      });
    },
  });
}
