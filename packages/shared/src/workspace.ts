import type { AuthUser } from './auth.js';

export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'REVOKED' | 'EXPIRED';

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceDetail extends WorkspaceSummary {
  memberCount: number;
}

export interface WorkspaceMemberItem {
  id: string;
  userId: string;
  email: string;
  name: string | null;
  role: WorkspaceRole;
  createdAt: string;
}

export interface WorkspaceInvitationItem {
  id: string;
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  email: string;
  role: WorkspaceRole;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  invitedByEmail: string | null;
  invitedByName: string | null;
}

export interface CreateWorkspaceRequest {
  name: string;
  slug?: string;
}

export interface UpdateWorkspaceRequest {
  name?: string;
  slug?: string;
}

export interface InviteMemberRequest {
  email: string;
  role: Exclude<WorkspaceRole, 'OWNER'>;
}

export interface UpdateMemberRoleRequest {
  role: WorkspaceRole;
}

export interface AuthSessionResponse {
  user: AuthUser;
  activeWorkspaceId: string | null;
  workspaces: WorkspaceSummary[];
}

export interface CreateInvitationResponse {
  invitation: WorkspaceInvitationItem;
  /**
   * Raw invitation token returned only in non-production environments or to the
   * inviting admin so local/test flows can accept/reject via token.
   */
  inviteToken?: string;
}
