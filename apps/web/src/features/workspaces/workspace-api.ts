import type {
  CreateInvitationResponse,
  CreateWorkspaceRequest,
  InviteMemberRequest,
  UpdateMemberRoleRequest,
  UpdateWorkspaceRequest,
  WorkspaceDetail,
  WorkspaceInvitationItem,
  WorkspaceMemberItem,
  WorkspaceSummary,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export const workspaceApi = {
  listWorkspaces: () => apiFetch<WorkspaceSummary[]>('workspaces'),

  createWorkspace: (input: CreateWorkspaceRequest) =>
    apiFetch<WorkspaceSummary>('workspaces', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  switchWorkspace: (workspaceId: string) =>
    apiFetch<{ activeWorkspaceId: string; workspace: WorkspaceSummary }>('workspaces/switch', {
      method: 'POST',
      body: JSON.stringify({ workspaceId }),
    }),

  getWorkspaceDetail: (workspaceId: string) =>
    apiFetch<WorkspaceDetail>(`workspaces/${workspaceId}`),

  updateWorkspace: (workspaceId: string, input: UpdateWorkspaceRequest) =>
    apiFetch<WorkspaceDetail>(`workspaces/${workspaceId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  listMembers: (workspaceId: string) =>
    apiFetch<WorkspaceMemberItem[]>(`workspaces/${workspaceId}/members`),

  updateMemberRole: (
    workspaceId: string,
    memberId: string,
    input: UpdateMemberRoleRequest,
  ) =>
    apiFetch<WorkspaceMemberItem>(`workspaces/${workspaceId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  removeMember: (workspaceId: string, memberId: string) =>
    apiFetch<{ message: string }>(`workspaces/${workspaceId}/members/${memberId}`, {
      method: 'DELETE',
    }),

  listWorkspaceInvitations: (workspaceId: string) =>
    apiFetch<WorkspaceInvitationItem[]>(`workspaces/${workspaceId}/invitations`),

  inviteMember: (workspaceId: string, input: InviteMemberRequest) =>
    apiFetch<CreateInvitationResponse>(`workspaces/${workspaceId}/invitations`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  revokeInvitation: (workspaceId: string, invitationId: string) =>
    apiFetch<{ message: string }>(`workspaces/${workspaceId}/invitations/${invitationId}`, {
      method: 'DELETE',
    }),

  listPendingInvitations: () =>
    apiFetch<WorkspaceInvitationItem[]>('invitations/pending'),

  acceptInvitation: (invitationId: string) =>
    apiFetch<{ workspaceId: string; message: string }>(
      `invitations/${invitationId}/accept`,
      { method: 'POST' },
    ),

  rejectInvitation: (invitationId: string) =>
    apiFetch<{ message: string }>(`invitations/${invitationId}/reject`, {
      method: 'POST',
    }),

  acceptInvitationByToken: (token: string) =>
    apiFetch<{ workspaceId: string; message: string }>('invitations/token/accept', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  rejectInvitationByToken: (token: string) =>
    apiFetch<{ message: string }>('invitations/token/reject', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
};
