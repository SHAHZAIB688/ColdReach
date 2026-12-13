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

export function useLeads(params: ListLeadsParams) {
  return useQuery({
    queryKey: ['leads', params],
    queryFn: () => leadApi.listLeads(params),
  });
}

export function useCreateLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateLeadRequest) => leadApi.createLead(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-lists'] });
    },
  });
}

export function useUpdateLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ leadId, input }: { leadId: string; input: UpdateLeadRequest }) =>
      leadApi.updateLead(leadId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-lists'] });
    },
  });
}

export function useDeleteLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (leadId: string) => leadApi.deleteLead(leadId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-lists'] });
    },
  });
}

export function usePreviewCsv() {
  return useMutation({
    mutationFn: (csvContent: string) => leadApi.previewCsv(csvContent),
  });
}

export function useImportCsv() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      csvContent: string;
      mapping: Record<string, LeadColumnMappingTarget>;
      listId?: string;
    }) => leadApi.importCsv(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-lists'] });
    },
  });
}

export function useLeadLists() {
  return useQuery({
    queryKey: ['lead-lists'],
    queryFn: () => leadApi.listLeadLists(),
  });
}

export function useCreateLeadList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateLeadListRequest) =>
      leadApi.createLeadList(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['lead-lists'] });
    },
  });
}

export function useUpdateLeadList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ listId, input }: { listId: string; input: UpdateLeadListRequest }) =>
      leadApi.updateLeadList(listId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['lead-lists'] });
    },
  });
}

export function useDeleteLeadList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (listId: string) => leadApi.deleteLeadList(listId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['lead-lists'] });
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
  });
}

export function useAddLeadsToList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ listId, leadIds }: { listId: string; leadIds: string[] }) =>
      leadApi.addLeadsToList(listId, leadIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-lists'] });
    },
  });
}

export function useRemoveLeadsFromList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ listId, leadIds }: { listId: string; leadIds: string[] }) =>
      leadApi.removeLeadsFromList(listId, leadIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      void queryClient.invalidateQueries({ queryKey: ['lead-lists'] });
    },
  });
}

export function useVerificationUsage() {
  return useQuery({
    queryKey: ['verification', 'usage'],
    queryFn: () => verificationApi.getUsage(),
  });
}

export function useLeadVerificationHistory(
  leadId: string | null,
  enabled = true,
) {
  return useQuery({
    queryKey: ['verification', 'history', leadId],
    queryFn: () => verificationApi.getLeadHistory(leadId!),
    enabled: Boolean(leadId) && enabled,
  });
}

export function useVerifyLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (leadId: string) => verificationApi.verifyLead(leadId),
    onSuccess: (_data, leadId) => {
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      void queryClient.invalidateQueries({
        queryKey: ['verification', 'usage'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['verification', 'history', leadId],
      });
    },
  });
}

export function useBulkVerifyLeads() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BulkVerifyLeadsRequest) =>
      verificationApi.bulkVerify(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      void queryClient.invalidateQueries({
        queryKey: ['verification', 'usage'],
      });
    },
  });
}
