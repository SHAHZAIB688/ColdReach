import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type {
  AuthUser,
  CreateInvitationResponse,
  InvitationStatus,
  WorkspaceDetail,
  WorkspaceInvitationItem,
  WorkspaceMemberItem,
  WorkspaceRole,
  WorkspaceSummary,
} from '@coldreach/shared';

import {
  generateOpaqueToken,
  hashOpaqueToken,
  normalizeEmail,
} from '../../common/crypto/token.util.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { env } from '../../config/env.js';
import { EntitlementService } from '../billing/entitlement.service.js';
import type { WorkspaceMembershipContext } from './workspace.decorators.js';
import type {
  CreateWorkspaceDto,
  InviteMemberDto,
  UpdateMemberRoleDto,
  UpdateWorkspaceDto,
} from './workspace.schemas.js';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function slugifyName(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base.length >= 2 ? base : 'workspace';
}

@Injectable()
export class WorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly entitlement?: EntitlementService,
  ) {}

  private mapInvitation(inv: {
    id: string;
    workspaceId: string;
    email: string;
    role: string;
    status: string;
    expiresAt: Date;
    createdAt: Date;
    workspace: { name: string; slug: string };
    invitedBy: { user: { email: string; name: string | null } } | null;
  }): WorkspaceInvitationItem {
    return {
      id: inv.id,
      workspaceId: inv.workspaceId,
      workspaceName: inv.workspace.name,
      workspaceSlug: inv.workspace.slug,
      email: inv.email,
      role: inv.role as WorkspaceRole,
      status: inv.status as InvitationStatus,
      expiresAt: inv.expiresAt.toISOString(),
      createdAt: inv.createdAt.toISOString(),
      invitedByEmail: inv.invitedBy?.user.email ?? null,
      invitedByName: inv.invitedBy?.user.name ?? null,
    };
  }

  private async ensureUniqueSlug(requestedSlug: string, excludeWorkspaceId?: string): Promise<string> {
    const existing = await this.prisma.client.workspace.findUnique({
      where: { slug: requestedSlug },
      select: { id: true },
    });
    if (!existing || existing.id === excludeWorkspaceId) {
      return requestedSlug;
    }
    throw new ConflictException('A workspace with this slug already exists.');
  }

  private async generateAvailableSlug(name: string): Promise<string> {
    const base = slugifyName(name);
    const existing = await this.prisma.client.workspace.findUnique({
      where: { slug: base },
      select: { id: true },
    });
    if (!existing) {
      return base;
    }
    const suffix = generateOpaqueToken().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6);
    return `${base}-${suffix}`;
  }

  async listUserWorkspaces(userId: string): Promise<WorkspaceSummary[]> {
    const memberships = await this.prisma.client.workspaceMember.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: {
        role: true,
        workspace: {
          select: {
            id: true,
            name: true,
            slug: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    return memberships.map((m) => ({
      id: m.workspace.id,
      name: m.workspace.name,
      slug: m.workspace.slug,
      role: m.role as WorkspaceRole,
      createdAt: m.workspace.createdAt.toISOString(),
      updatedAt: m.workspace.updatedAt.toISOString(),
    }));
  }

  async createWorkspace(
    userId: string,
    sessionId: string,
    dto: CreateWorkspaceDto,
  ): Promise<WorkspaceSummary> {
    const slug = dto.slug
      ? await this.ensureUniqueSlug(dto.slug)
      : await this.generateAvailableSlug(dto.name);

    const created = await this.prisma.client.$transaction(async (tx) => {
      const workspace = await tx.workspace.create({
        data: {
          name: dto.name,
          slug,
        },
      });

      const membership = await tx.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId,
          role: 'OWNER',
        },
      });

      await tx.session.update({
        where: { id: sessionId },
        data: { activeWorkspaceId: workspace.id },
      });

      await tx.auditLog.create({
        data: {
          workspaceId: workspace.id,
          actorUserId: userId,
          workspaceMemberId: membership.id,
          action: 'workspace.created',
          entityType: 'Workspace',
          entityId: workspace.id,
          metadata: { name: workspace.name, slug: workspace.slug },
        },
      });

      return workspace;
    });

    return {
      id: created.id,
      name: created.name,
      slug: created.slug,
      role: 'OWNER',
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  }

  async switchWorkspace(
    userId: string,
    sessionId: string,
    workspaceId: string,
  ): Promise<{ activeWorkspaceId: string; workspace: WorkspaceSummary }> {
    const membership = await this.prisma.client.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId,
        },
      },
      select: {
        role: true,
        workspace: {
          select: {
            id: true,
            name: true,
            slug: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You do not have access to this workspace.');
    }

    await this.prisma.client.session.update({
      where: { id: sessionId },
      data: { activeWorkspaceId: workspaceId },
    });

    return {
      activeWorkspaceId: workspaceId,
      workspace: {
        id: membership.workspace.id,
        name: membership.workspace.name,
        slug: membership.workspace.slug,
        role: membership.role as WorkspaceRole,
        createdAt: membership.workspace.createdAt.toISOString(),
        updatedAt: membership.workspace.updatedAt.toISOString(),
      },
    };
  }

  async getWorkspaceDetail(membership: WorkspaceMembershipContext): Promise<WorkspaceDetail> {
    const memberCount = await this.prisma.client.workspaceMember.count({
      where: { workspaceId: membership.workspaceId },
    });

    return {
      id: membership.workspace.id,
      name: membership.workspace.name,
      slug: membership.workspace.slug,
      role: membership.role,
      memberCount,
      createdAt: membership.workspace.createdAt.toISOString(),
      updatedAt: membership.workspace.updatedAt.toISOString(),
    };
  }

  async updateWorkspace(
    membership: WorkspaceMembershipContext,
    dto: UpdateWorkspaceDto,
  ): Promise<WorkspaceDetail> {
    if (dto.slug) {
      await this.ensureUniqueSlug(dto.slug, membership.workspaceId);
    }

    const updated = await this.prisma.client.$transaction(async (tx) => {
      const workspace = await tx.workspace.update({
        where: { id: membership.workspaceId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.slug !== undefined ? { slug: dto.slug } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          workspaceId: membership.workspaceId,
          actorUserId: membership.userId,
          workspaceMemberId: membership.id,
          action: 'workspace.updated',
          entityType: 'Workspace',
          entityId: workspace.id,
          metadata: {
            ...(dto.name !== undefined ? { name: dto.name } : {}),
            ...(dto.slug !== undefined ? { slug: dto.slug } : {}),
          },
        },
      });

      return workspace;
    });

    const memberCount = await this.prisma.client.workspaceMember.count({
      where: { workspaceId: membership.workspaceId },
    });

    return {
      id: updated.id,
      name: updated.name,
      slug: updated.slug,
      role: membership.role,
      memberCount,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async listMembers(workspaceId: string): Promise<WorkspaceMemberItem[]> {
    const members = await this.prisma.client.workspaceMember.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        userId: true,
        role: true,
        createdAt: true,
        user: {
          select: {
            email: true,
            name: true,
          },
        },
      },
    });

    return members.map((m) => ({
      id: m.id,
      userId: m.userId,
      email: m.user.email,
      name: m.user.name,
      role: m.role as WorkspaceRole,
      createdAt: m.createdAt.toISOString(),
    }));
  }

  async updateMemberRole(
    actor: WorkspaceMembershipContext,
    targetMemberId: string,
    dto: UpdateMemberRoleDto,
  ): Promise<WorkspaceMemberItem> {
    const target = await this.prisma.client.workspaceMember.findUnique({
      where: {
        id_workspaceId: {
          id: targetMemberId,
          workspaceId: actor.workspaceId,
        },
      },
      select: {
        id: true,
        userId: true,
        role: true,
        createdAt: true,
        user: { select: { email: true, name: true } },
      },
    });

    if (!target) {
      throw new NotFoundException('Workspace member not found.');
    }

    if (target.role === 'OWNER' && dto.role !== 'OWNER') {
      const ownerCount = await this.prisma.client.workspaceMember.count({
        where: { workspaceId: actor.workspaceId, role: 'OWNER' },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException('Cannot demote the last owner of a workspace.');
      }
    }

    const updated = await this.prisma.client.$transaction(async (tx) => {
      const member = await tx.workspaceMember.update({
        where: {
          id_workspaceId: {
            id: targetMemberId,
            workspaceId: actor.workspaceId,
          },
        },
        data: { role: dto.role },
      });

      await tx.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'workspace.member_role_updated',
          entityType: 'WorkspaceMember',
          entityId: target.id,
          metadata: { previousRole: target.role, nextRole: dto.role },
        },
      });

      return member;
    });

    return {
      id: updated.id,
      userId: target.userId,
      email: target.user.email,
      name: target.user.name,
      role: updated.role as WorkspaceRole,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async removeMember(
    actor: WorkspaceMembershipContext,
    targetMemberId: string,
  ): Promise<{ message: string }> {
    const target = await this.prisma.client.workspaceMember.findUnique({
      where: {
        id_workspaceId: {
          id: targetMemberId,
          workspaceId: actor.workspaceId,
        },
      },
      select: {
        id: true,
        userId: true,
        role: true,
      },
    });

    if (!target) {
      throw new NotFoundException('Workspace member not found.');
    }

    const isSelf = target.userId === actor.userId;

    if (!isSelf) {
      if (actor.role !== 'OWNER' && actor.role !== 'ADMIN') {
        throw new ForbiddenException('Insufficient permissions to remove members.');
      }
      if (actor.role === 'ADMIN' && (target.role === 'OWNER' || target.role === 'ADMIN')) {
        throw new ForbiddenException('Admins cannot remove owners or other admins.');
      }
    }

    if (target.role === 'OWNER') {
      const ownerCount = await this.prisma.client.workspaceMember.count({
        where: { workspaceId: actor.workspaceId, role: 'OWNER' },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException('Cannot remove the last owner of a workspace.');
      }
    }

    await this.prisma.client.$transaction(async (tx) => {
      await tx.workspaceMember.delete({
        where: {
          id_workspaceId: {
            id: targetMemberId,
            workspaceId: actor.workspaceId,
          },
        },
      });

      await tx.session.updateMany({
        where: {
          userId: target.userId,
          activeWorkspaceId: actor.workspaceId,
        },
        data: { activeWorkspaceId: null },
      });

      await tx.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: isSelf ? null : actor.id,
          action: 'workspace.member_removed',
          entityType: 'WorkspaceMember',
          entityId: target.id,
          metadata: { removedUserId: target.userId, selfRemoved: isSelf },
        },
      });
    });

    return { message: 'Member removed from workspace.' };
  }

  async listWorkspaceInvitations(workspaceId: string): Promise<WorkspaceInvitationItem[]> {
    const invitations = await this.prisma.client.invitation.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        workspaceId: true,
        email: true,
        role: true,
        status: true,
        expiresAt: true,
        createdAt: true,
        workspace: { select: { name: true, slug: true } },
        invitedBy: { select: { user: { select: { email: true, name: true } } } },
      },
    });

    return invitations.map((inv) => this.mapInvitation(inv));
  }

  async inviteMember(
    actor: WorkspaceMembershipContext,
    dto: InviteMemberDto,
  ): Promise<CreateInvitationResponse> {
    if (this.entitlement) {
      await this.entitlement.assertWithinLimit(actor.workspaceId, 'teamMembers', 1);
    }
    const email = normalizeEmail(dto.email);

    const existingUser = await this.prisma.client.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      const existingMember = await this.prisma.client.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: actor.workspaceId,
            userId: existingUser.id,
          },
        },
        select: { id: true },
      });
      if (existingMember) {
        throw new ConflictException('This user is already a member of the workspace.');
      }
    }

    const existingPending = await this.prisma.client.invitation.findFirst({
      where: {
        workspaceId: actor.workspaceId,
        email,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    });

    if (existingPending) {
      throw new ConflictException('A pending invitation already exists for this email.');
    }

    const rawToken = generateOpaqueToken();
    const tokenHash = hashOpaqueToken(rawToken);
    const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

    const created = await this.prisma.client.$transaction(async (tx) => {
      const invitation = await tx.invitation.create({
        data: {
          workspaceId: actor.workspaceId,
          invitedByMemberId: actor.id,
          email,
          role: dto.role,
          tokenHash,
          expiresAt,
        },
        select: {
          id: true,
          workspaceId: true,
          email: true,
          role: true,
          status: true,
          expiresAt: true,
          createdAt: true,
          workspace: { select: { name: true, slug: true } },
          invitedBy: { select: { user: { select: { email: true, name: true } } } },
        },
      });

      await tx.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'workspace.member_invited',
          entityType: 'Invitation',
          entityId: invitation.id,
          metadata: { email, role: dto.role },
        },
      });

      return invitation;
    });

    return {
      invitation: this.mapInvitation(created),
      ...(env.NODE_ENV !== 'production' ? { inviteToken: rawToken } : {}),
    };
  }

  async revokeInvitation(
    actor: WorkspaceMembershipContext,
    invitationId: string,
  ): Promise<{ message: string }> {
    const invitation = await this.prisma.client.invitation.findFirst({
      where: { id: invitationId, workspaceId: actor.workspaceId },
      select: { id: true, status: true },
    });

    if (!invitation) {
      throw new NotFoundException('Invitation not found.');
    }

    if (invitation.status !== 'PENDING') {
      throw new BadRequestException('Only pending invitations can be revoked.');
    }

    await this.prisma.client.$transaction([
      this.prisma.client.invitation.update({
        where: { id: invitation.id },
        data: { status: 'REVOKED' },
      }),
      this.prisma.client.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'workspace.invitation_revoked',
          entityType: 'Invitation',
          entityId: invitation.id,
        },
      }),
    ]);

    return { message: 'Invitation revoked.' };
  }

  async listPendingInvitationsForUser(email: string): Promise<WorkspaceInvitationItem[]> {
    const normalized = normalizeEmail(email);
    const invitations = await this.prisma.client.invitation.findMany({
      where: {
        email: normalized,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        workspaceId: true,
        email: true,
        role: true,
        status: true,
        expiresAt: true,
        createdAt: true,
        workspace: { select: { name: true, slug: true } },
        invitedBy: { select: { user: { select: { email: true, name: true } } } },
      },
    });

    return invitations.map((inv) => this.mapInvitation(inv));
  }

  private async acceptInvitationRecord(
    invitation: {
      id: string;
      workspaceId: string;
      email: string;
      role: string;
      status: string;
      expiresAt: Date;
    },
    user: AuthUser,
    sessionId: string,
  ): Promise<{ workspaceId: string; message: string }> {
    if (normalizeEmail(invitation.email) !== normalizeEmail(user.email)) {
      throw new ForbiddenException('This invitation is addressed to a different email address.');
    }

    if (invitation.status !== 'PENDING') {
      throw new BadRequestException('This invitation is no longer pending.');
    }

    if (invitation.expiresAt.getTime() <= Date.now()) {
      await this.prisma.client.invitation.update({
        where: { id: invitation.id },
        data: { status: 'EXPIRED' },
      });
      throw new BadRequestException('This invitation has expired.');
    }

    await this.prisma.client.$transaction(async (tx) => {
      const existingMember = await tx.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: invitation.workspaceId,
            userId: user.id,
          },
        },
      });

      const membership =
        existingMember ??
        (await tx.workspaceMember.create({
          data: {
            workspaceId: invitation.workspaceId,
            userId: user.id,
            role: invitation.role as WorkspaceRole,
          },
        }));

      await tx.invitation.update({
        where: { id: invitation.id },
        data: {
          status: 'ACCEPTED',
          acceptedAt: new Date(),
        },
      });

      await tx.session.update({
        where: { id: sessionId },
        data: { activeWorkspaceId: invitation.workspaceId },
      });

      await tx.auditLog.create({
        data: {
          workspaceId: invitation.workspaceId,
          actorUserId: user.id,
          workspaceMemberId: membership.id,
          action: 'workspace.invitation_accepted',
          entityType: 'Invitation',
          entityId: invitation.id,
        },
      });
    });

    return { workspaceId: invitation.workspaceId, message: 'Invitation accepted.' };
  }

  private async rejectInvitationRecord(
    invitation: {
      id: string;
      workspaceId: string;
      email: string;
      status: string;
    },
    user: AuthUser,
  ): Promise<{ message: string }> {
    if (normalizeEmail(invitation.email) !== normalizeEmail(user.email)) {
      throw new ForbiddenException('This invitation is addressed to a different email address.');
    }

    if (invitation.status !== 'PENDING') {
      throw new BadRequestException('This invitation is no longer pending.');
    }

    await this.prisma.client.$transaction([
      this.prisma.client.invitation.update({
        where: { id: invitation.id },
        data: {
          status: 'REJECTED',
          rejectedAt: new Date(),
        },
      }),
      this.prisma.client.auditLog.create({
        data: {
          workspaceId: invitation.workspaceId,
          actorUserId: user.id,
          action: 'workspace.invitation_rejected',
          entityType: 'Invitation',
          entityId: invitation.id,
        },
      }),
    ]);

    return { message: 'Invitation rejected.' };
  }

  async acceptInvitationById(
    invitationId: string,
    user: AuthUser,
    sessionId: string,
  ): Promise<{ workspaceId: string; message: string }> {
    const invitation = await this.prisma.client.invitation.findUnique({
      where: { id: invitationId },
      select: {
        id: true,
        workspaceId: true,
        email: true,
        role: true,
        status: true,
        expiresAt: true,
      },
    });
    if (!invitation) {
      throw new NotFoundException('Invitation not found.');
    }
    return this.acceptInvitationRecord(invitation, user, sessionId);
  }

  async acceptInvitationByToken(
    rawToken: string,
    user: AuthUser,
    sessionId: string,
  ): Promise<{ workspaceId: string; message: string }> {
    const tokenHash = hashOpaqueToken(rawToken);
    const invitation = await this.prisma.client.invitation.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        workspaceId: true,
        email: true,
        role: true,
        status: true,
        expiresAt: true,
      },
    });
    if (!invitation) {
      throw new NotFoundException('Invitation not found.');
    }
    return this.acceptInvitationRecord(invitation, user, sessionId);
  }

  async rejectInvitationById(invitationId: string, user: AuthUser): Promise<{ message: string }> {
    const invitation = await this.prisma.client.invitation.findUnique({
      where: { id: invitationId },
      select: {
        id: true,
        workspaceId: true,
        email: true,
        status: true,
      },
    });
    if (!invitation) {
      throw new NotFoundException('Invitation not found.');
    }
    return this.rejectInvitationRecord(invitation, user);
  }

  async rejectInvitationByToken(rawToken: string, user: AuthUser): Promise<{ message: string }> {
    const tokenHash = hashOpaqueToken(rawToken);
    const invitation = await this.prisma.client.invitation.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        workspaceId: true,
        email: true,
        status: true,
      },
    });
    if (!invitation) {
      throw new NotFoundException('Invitation not found.');
    }
    return this.rejectInvitationRecord(invitation, user);
  }
}
