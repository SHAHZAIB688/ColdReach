import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  ApiSuccess,
  AuthUser,
  CreateInvitationResponse,
  WorkspaceDetail,
  WorkspaceInvitationItem,
  WorkspaceMemberItem,
  WorkspaceSummary,
} from '@coldreach/shared';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import {
  CurrentSession,
  CurrentUser,
  type AuthenticatedSession,
} from '../auth/auth.decorators.js';
import {
  CurrentMembership,
  WorkspaceRoles,
  type WorkspaceMembershipContext,
} from './workspace.decorators.js';
import { WorkspaceMemberGuard, WorkspaceRolesGuard } from './workspace.guards.js';
import {
  createWorkspaceSchema,
  inviteMemberSchema,
  switchWorkspaceSchema,
  updateMemberRoleSchema,
  updateWorkspaceSchema,
  type CreateWorkspaceDto,
  type InviteMemberDto,
  type SwitchWorkspaceDto,
  type UpdateMemberRoleDto,
  type UpdateWorkspaceDto,
} from './workspace.schemas.js';
import { WorkspaceService } from './workspace.service.js';

@Controller('workspaces')
export class WorkspaceController {
  constructor(private readonly workspaceService: WorkspaceService) {}

  @Get()
  async listWorkspaces(@CurrentUser() user: AuthUser): Promise<ApiSuccess<WorkspaceSummary[]>> {
    const data = await this.workspaceService.listUserWorkspaces(user.id);
    return { data };
  }

  @Post()
  async createWorkspace(
    @CurrentUser() user: AuthUser,
    @CurrentSession() session: AuthenticatedSession,
    @Body(new ZodValidationPipe(createWorkspaceSchema)) dto: CreateWorkspaceDto,
  ): Promise<ApiSuccess<WorkspaceSummary>> {
    const data = await this.workspaceService.createWorkspace(user.id, session.id, dto);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('switch')
  async switchWorkspace(
    @CurrentUser() user: AuthUser,
    @CurrentSession() session: AuthenticatedSession,
    @Body(new ZodValidationPipe(switchWorkspaceSchema)) dto: SwitchWorkspaceDto,
  ): Promise<ApiSuccess<{ activeWorkspaceId: string; workspace: WorkspaceSummary }>> {
    const data = await this.workspaceService.switchWorkspace(
      user.id,
      session.id,
      dto.workspaceId,
    );
    return { data };
  }

  @UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
  @Get(':workspaceId')
  async getWorkspace(
    @CurrentMembership() membership: WorkspaceMembershipContext,
  ): Promise<ApiSuccess<WorkspaceDetail>> {
    const data = await this.workspaceService.getWorkspaceDetail(membership);
    return { data };
  }

  @UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
  @WorkspaceRoles('OWNER', 'ADMIN')
  @Patch(':workspaceId')
  async updateWorkspace(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(updateWorkspaceSchema)) dto: UpdateWorkspaceDto,
  ): Promise<ApiSuccess<WorkspaceDetail>> {
    const data = await this.workspaceService.updateWorkspace(membership, dto);
    return { data };
  }

  @UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
  @Get(':workspaceId/members')
  async listMembers(
    @CurrentMembership() membership: WorkspaceMembershipContext,
  ): Promise<ApiSuccess<WorkspaceMemberItem[]>> {
    const data = await this.workspaceService.listMembers(membership.workspaceId);
    return { data };
  }

  @UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
  @WorkspaceRoles('OWNER')
  @Patch(':workspaceId/members/:memberId')
  async updateMemberRole(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('memberId') memberId: string,
    @Body(new ZodValidationPipe(updateMemberRoleSchema)) dto: UpdateMemberRoleDto,
  ): Promise<ApiSuccess<WorkspaceMemberItem>> {
    const data = await this.workspaceService.updateMemberRole(membership, memberId, dto);
    return { data };
  }

  @UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
  @Delete(':workspaceId/members/:memberId')
  async removeMember(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('memberId') memberId: string,
  ): Promise<ApiSuccess<{ message: string }>> {
    const data = await this.workspaceService.removeMember(membership, memberId);
    return { data };
  }

  @UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
  @WorkspaceRoles('OWNER', 'ADMIN')
  @Get(':workspaceId/invitations')
  async listInvitations(
    @CurrentMembership() membership: WorkspaceMembershipContext,
  ): Promise<ApiSuccess<WorkspaceInvitationItem[]>> {
    const data = await this.workspaceService.listWorkspaceInvitations(membership.workspaceId);
    return { data };
  }

  @UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
  @WorkspaceRoles('OWNER', 'ADMIN')
  @Post(':workspaceId/invitations')
  async inviteMember(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(inviteMemberSchema)) dto: InviteMemberDto,
  ): Promise<ApiSuccess<CreateInvitationResponse>> {
    const data = await this.workspaceService.inviteMember(membership, dto);
    return { data };
  }

  @UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
  @WorkspaceRoles('OWNER', 'ADMIN')
  @Delete(':workspaceId/invitations/:invitationId')
  async revokeInvitation(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('invitationId') invitationId: string,
  ): Promise<ApiSuccess<{ message: string }>> {
    const data = await this.workspaceService.revokeInvitation(membership, invitationId);
    return { data };
  }
}
