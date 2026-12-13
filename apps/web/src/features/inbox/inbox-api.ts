import type {
  ConversationDetailItem,
  ConversationListItem,
  ConversationStatus,
  SyncRepliesResponse,
  UpdateConversationRequest,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export interface ListConversationsParams {
  status?: ConversationStatus | '';
  isRead?: 'true' | 'false' | '';
  search?: string;
}

export const inboxApi = {
  listConversations: (workspaceId: string, params: ListConversationsParams) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.isRead) qs.set('isRead', params.isRead);
    if (params.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<ConversationListItem[]>(
      `workspaces/${workspaceId}/inbox/conversations${suffix}`,
    );
  },

  getConversation: (workspaceId: string, conversationId: string) =>
    apiFetch<ConversationDetailItem>(
      `workspaces/${workspaceId}/inbox/conversations/${conversationId}`,
    ),

  updateConversation: (
    workspaceId: string,
    conversationId: string,
    input: UpdateConversationRequest,
  ) =>
    apiFetch<ConversationDetailItem>(
      `workspaces/${workspaceId}/inbox/conversations/${conversationId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
    ),

  syncAll: (workspaceId: string) =>
    apiFetch<SyncRepliesResponse>(`workspaces/${workspaceId}/inbox/sync`, {
      method: 'POST',
    }),
};
