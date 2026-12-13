import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import type {
  AdminAuditLogItem,
  AdminPlatformStats,
  AdminUserItem,
  AdminWorkspaceItem,
  ApiSuccess,
  AuthUser,
} from '@coldreach/shared';
import { z } from 'zod';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { CurrentUser } from '../auth/auth.decorators.js';
import { AdminService } from './admin.service.js';
import { PlatformAdminGuard } from './platform-admin.guard.js';

export const updateAdminUserSchema = z.object({
  isSuspended: z.boolean().optional(),
  isPlatformAdmin: z.boolean().optional(),
});

export const updateAdminWorkspaceSchema = z.object({
  isSuspended: z.boolean().optional(),
  planId: z.enum(['free', 'starter', 'pro', 'business']).optional(),
  subscriptionStatus: z
    .enum([
      'TRIALING',
      'ACTIVE',
      'PAST_DUE',
      'CANCELED',
      'INCOMPLETE',
      'PAUSED',
    ])
    .optional(),
});

@Controller('admin')
@UseGuards(PlatformAdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  async getStats(): Promise<ApiSuccess<AdminPlatformStats>> {
    const data = await this.adminService.getPlatformStats();
    return { data };
  }

  @Get('users')
  async listUsers(): Promise<ApiSuccess<AdminUserItem[]>> {
    const data = await this.adminService.listUsers();
    return { data };
  }

  @Patch('users/:userId')
  async updateUser(
    @CurrentUser() admin: AuthUser,
    @Param('userId') userId: string,
    @Body(new ZodValidationPipe(updateAdminUserSchema))
    dto: z.infer<typeof updateAdminUserSchema>,
  ): Promise<ApiSuccess<AdminUserItem>> {
    const data = await this.adminService.updateUser(admin.id, userId, dto);
    return { data };
  }

  @Get('workspaces')
  async listWorkspaces(): Promise<ApiSuccess<AdminWorkspaceItem[]>> {
    const data = await this.adminService.listWorkspaces();
    return { data };
  }

  @Patch('workspaces/:workspaceId')
  async updateWorkspace(
    @CurrentUser() admin: AuthUser,
    @Param('workspaceId') workspaceId: string,
    @Body(new ZodValidationPipe(updateAdminWorkspaceSchema))
    dto: z.infer<typeof updateAdminWorkspaceSchema>,
  ): Promise<ApiSuccess<AdminWorkspaceItem>> {
    const data = await this.adminService.updateWorkspace(
      admin.id,
      workspaceId,
      dto,
    );
    return { data };
  }

  @Get('audit-logs')
  async listAuditLogs(): Promise<ApiSuccess<AdminAuditLogItem[]>> {
    const data = await this.adminService.listAuditLogs();
    return { data };
  }
}
