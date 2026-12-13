'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateConversationRequest } from '@coldreach/shared';

import { inboxApi, type ListConversationsParams } from './inbox-api';

export function useConversations(params: ListConversationsParams) {
  return useQuery({
    queryKey: ['conversations', params],
    queryFn: () => inboxApi.listConversations(params),
  });
}

export function useConversationDetail(conversationId: string | null) {
  return useQuery({
    queryKey: ['conversation', conversationId],
    queryFn: () => inboxApi.getConversation(conversationId!),
    enabled: Boolean(conversationId),
  });
}

export function useUpdateConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      conversationId,
      input,
    }: {
      conversationId: string;
      input: UpdateConversationRequest;
    }) => inboxApi.updateConversation(conversationId, input),
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: ['conversations'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['conversation', vars.conversationId],
      });
    },
  });
}

export function useSyncReplies() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => inboxApi.syncAll(),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['conversations'],
      });
    },
  });
}
