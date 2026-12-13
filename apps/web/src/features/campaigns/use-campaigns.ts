'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateCampaignRequest,
  PreviewEmailRequest,
  SendTestEmailRequest,
  UpdateCampaignRequest,
} from '@coldreach/shared';

import { campaignApi } from './campaign-api';

export function useCampaigns(workspaceId: string | null) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'campaigns'],
    queryFn: () => campaignApi.listCampaigns(workspaceId!),
    enabled: Boolean(workspaceId),
  });
}

export function useCampaignDetail(
  workspaceId: string | null,
  campaignId: string | null,
) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'campaigns', campaignId],
    queryFn: () => campaignApi.getCampaign(workspaceId!, campaignId!),
    enabled: Boolean(workspaceId) && Boolean(campaignId),
  });
}

export function useCreateCampaign(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCampaignRequest) =>
      campaignApi.createCampaign(workspaceId!, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'campaigns'],
      });
    },
  });
}

export function useUpdateCampaign(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      campaignId,
      input,
    }: {
      campaignId: string;
      input: UpdateCampaignRequest;
    }) => campaignApi.updateCampaign(workspaceId!, campaignId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'campaigns'],
      });
    },
  });
}

export function useDuplicateCampaign(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (campaignId: string) =>
      campaignApi.duplicateCampaign(workspaceId!, campaignId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'campaigns'],
      });
    },
  });
}

export function useDeleteCampaign(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (campaignId: string) =>
      campaignApi.deleteCampaign(workspaceId!, campaignId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'campaigns'],
      });
    },
  });
}

export function useArchiveCampaign(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (campaignId: string) =>
      campaignApi.archiveCampaign(workspaceId!, campaignId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'campaigns'],
      });
    },
  });
}

export function usePauseCampaign(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (campaignId: string) =>
      campaignApi.pauseCampaign(workspaceId!, campaignId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'campaigns'],
      });
    },
  });
}

export function useResumeCampaign(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (campaignId: string) =>
      campaignApi.resumeCampaign(workspaceId!, campaignId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'campaigns'],
      });
    },
  });
}

export function useLaunchCampaign(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (campaignId: string) =>
      campaignApi.launchCampaign(workspaceId!, campaignId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'campaigns'],
      });
    },
  });
}

export function usePreviewEmail(workspaceId: string | null) {
  return useMutation({
    mutationFn: (input: PreviewEmailRequest) =>
      campaignApi.previewEmail(workspaceId!, input),
  });
}

export function useSendTestEmail(workspaceId: string | null) {
  return useMutation({
    mutationFn: (input: SendTestEmailRequest) =>
      campaignApi.sendTestEmail(workspaceId!, input),
  });
}
