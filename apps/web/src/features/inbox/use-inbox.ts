'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateConversationRequest } from '@coldreach/shared';

import { inboxApi, type ListConversationsParams } from './inbox-api';

export function useConversations(
  workspaceId: string | null,
  params: ListConversationsParams,
) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'inbox', 'conversations', params],
    queryFn: () => inboxApi.listConversations(workspaceId!, params),
    enabled: Boolean(workspaceId),
  });
}

export function useConversationDetail(
  workspaceId: string | null,
  conversationId: string | null,
) {
  return useQuery({
    queryKey: ['workspaces', workspaceId, 'inbox', 'conversation', conversationId],
    queryFn: () => inboxApi.getConversation(workspaceId!, conversationId!),
    enabled: Boolean(workspaceId) && Boolean(conversationId),
  });
}

export function useUpdateConversation(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      conversationId,
      input,
    }: {
      conversationId: string;
      input: UpdateConversationRequest;
    }) => inboxApi.updateConversation(workspaceId!, conversationId, input),
    onSuccess: (_data, vars) => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'inbox', 'conversations'],
      });
      void queryClient.invalidateQueries({
        queryKey: [
          'workspaces',
          workspaceId,
          'inbox',
          'conversation',
          vars.conversationId,
        ],
      });
    },
  });
}

export function useSyncReplies(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => inboxApi.syncAll(workspaceId!),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['workspaces', workspaceId, 'inbox'],
      });
    },
  });
}
