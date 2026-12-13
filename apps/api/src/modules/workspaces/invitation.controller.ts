import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import type { ApiSuccess, AuthUser, WorkspaceInvitationItem } from '@coldreach/shared';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import {
  CurrentSession,
  CurrentUser,
  type AuthenticatedSession,
} from '../auth/auth.decorators.js';
import { invitationTokenSchema, type InvitationTokenDto } from './workspace.schemas.js';
import { WorkspaceService } from './workspace.service.js';

@Controller('invitations')
export class InvitationController {
  constructor(private readonly workspaceService: WorkspaceService) {}

  @Get('pending')
  async listPendingInvitations(
    @CurrentUser() user: AuthUser,
  ): Promise<ApiSuccess<WorkspaceInvitationItem[]>> {
    const data = await this.workspaceService.listPendingInvitationsForUser(user.email);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':invitationId/accept')
  async acceptById(
    @Param('invitationId') invitationId: string,
    @CurrentUser() user: AuthUser,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<ApiSuccess<{ workspaceId: string; message: string }>> {
    const data = await this.workspaceService.acceptInvitationById(
      invitationId,
      user,
      session.id,
    );
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':invitationId/reject')
  async rejectById(
    @Param('invitationId') invitationId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<ApiSuccess<{ message: string }>> {
    const data = await this.workspaceService.rejectInvitationById(invitationId, user);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('token/accept')
  async acceptByToken(
    @Body(new ZodValidationPipe(invitationTokenSchema)) dto: InvitationTokenDto,
    @CurrentUser() user: AuthUser,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<ApiSuccess<{ workspaceId: string; message: string }>> {
    const data = await this.workspaceService.acceptInvitationByToken(
      dto.token,
      user,
      session.id,
    );
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('token/reject')
  async rejectByToken(
    @Body(new ZodValidationPipe(invitationTokenSchema)) dto: InvitationTokenDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ApiSuccess<{ message: string }>> {
    const data = await this.workspaceService.rejectInvitationByToken(dto.token, user);
    return { data };
  }
}
