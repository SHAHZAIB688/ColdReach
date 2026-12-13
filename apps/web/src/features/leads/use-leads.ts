'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  BulkVerifyLeadsRequest,
  CreateLeadListRequest,
  CreateLeadRequest,
  LeadColumnMappingTarget,
  UpdateLeadListRequest,
  UpdateLeadRequest,
} from '@coldreach/shared';

import { leadApi, type ListLeadsParams } from './lead-api';
import { verificationApi } from './verification-api';

export function useLeads(workspaceId: string | null, params: ListLeadsParams) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'leads', params],
    queryFn: () => leadApi.listLeads(workspaceId!, params),
    enabled: Boolean(workspaceId),
  });
}

export function useCreateLead(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateLeadRequest) => leadApi.createLead(workspaceId!, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'leads'] });
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'lead-lists'],
      });
    },
  });
}

export function useUpdateLead(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ leadId, input }: { leadId: string; input: UpdateLeadRequest }) =>
      leadApi.updateLead(workspaceId!, leadId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'leads'] });
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'lead-lists'],
      });
    },
  });
}

export function useDeleteLead(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (leadId: string) => leadApi.deleteLead(workspaceId!, leadId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'leads'] });
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'lead-lists'],
      });
    },
  });
}

export function usePreviewCsv(workspaceId: string | null) {
  return useMutation({
    mutationFn: (csvContent: string) => leadApi.previewCsv(workspaceId!, csvContent),
  });
}

export function useImportCsv(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      csvContent: string;
      mapping: Record<string, LeadColumnMappingTarget>;
      listId?: string;
    }) => leadApi.importCsv(workspaceId!, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'leads'] });
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'lead-lists'],
      });
    },
  });
}

export function useLeadLists(workspaceId: string | null) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'lead-lists'],
    queryFn: () => leadApi.listLeadLists(workspaceId!),
    enabled: Boolean(workspaceId),
  });
}

export function useCreateLeadList(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateLeadListRequest) =>
      leadApi.createLeadList(workspaceId!, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'lead-lists'],
      });
    },
  });
}

export function useUpdateLeadList(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ listId, input }: { listId: string; input: UpdateLeadListRequest }) =>
      leadApi.updateLeadList(workspaceId!, listId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'lead-lists'],
      });
    },
  });
}

export function useDeleteLeadList(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (listId: string) => leadApi.deleteLeadList(workspaceId!, listId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'lead-lists'],
      });
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'leads'] });
    },
  });
}

export function useAddLeadsToList(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ listId, leadIds }: { listId: string; leadIds: string[] }) =>
      leadApi.addLeadsToList(workspaceId!, listId, leadIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'leads'] });
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'lead-lists'],
      });
    },
  });
}

export function useRemoveLeadsFromList(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ listId, leadIds }: { listId: string; leadIds: string[] }) =>
      leadApi.removeLeadsFromList(workspaceId!, listId, leadIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'leads'] });
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'lead-lists'],
      });
    },
  });
}

export function useVerificationUsage(workspaceId: string | null) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'verification', 'usage'],
    queryFn: () => verificationApi.getUsage(workspaceId!),
    enabled: Boolean(workspaceId),
  });
}

export function useLeadVerificationHistory(
  workspaceId: string | null,
  leadId: string | null,
) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'verification', 'history', leadId],
    queryFn: () => verificationApi.getLeadHistory(workspaceId!, leadId!),
    enabled: Boolean(workspaceId) && Boolean(leadId),
  });
}

export function useVerifyLead(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (leadId: string) => verificationApi.verifyLead(workspaceId!, leadId),
    onSuccess: (_data, leadId) => {
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'leads'] });
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'verification', 'usage'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'verification', 'history', leadId],
      });
    },
  });
}

export function useBulkVerifyLeads(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BulkVerifyLeadsRequest) =>
      verificationApi.bulkVerify(workspaceId!, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'leads'] });
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'verification', 'usage'],
      });
    },
  });
}
