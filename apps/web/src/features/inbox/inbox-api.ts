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
  listConversations: (params: ListConversationsParams) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.isRead) qs.set('isRead', params.isRead);
    if (params.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<ConversationListItem[]>(
      `inbox/conversations${suffix}`,
    );
  },

  getConversation: (conversationId: string) =>
    apiFetch<ConversationDetailItem>(
      `inbox/conversations/${conversationId}`,
    ),

  updateConversation: (
    conversationId: string,
    input: UpdateConversationRequest,
  ) =>
    apiFetch<ConversationDetailItem>(`inbox/conversations/${conversationId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  syncAll: () =>
    apiFetch<SyncRepliesResponse>('inbox/sync', {
      method: 'POST',
    }),
};
