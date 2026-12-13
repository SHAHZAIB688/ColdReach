import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  AdminAnalyticsResponse,
  AdminAuditLogItem,
  AdminCampaignItem,
  AdminEmailAccountItem,
  AdminPaymentItem,
  AdminPlanItem,
  AdminPlatformSettings,
  AdminPlatformStats,
  AdminRevenueOverview,
  AdminSubscriptionItem,
  AdminSystemLogItem,
  AdminUserDetail,
  AdminUserItem,
  AdminWorkspaceDetail,
  AdminWorkspaceItem,
  AnalyticsDateRange,
  ApiSuccess,
  AuthUser,
} from '@coldreach/shared';
import { z } from 'zod';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { CurrentUser } from '../auth/auth.decorators.js';
import { AdminService } from './admin.service.js';
import { PlatformAdminGuard } from './platform-admin.guard.js';

const planIdSchema = z.enum(['free', 'starter', 'pro', 'business']);
const subscriptionStatusSchema = z.enum([
  'TRIALING',
  'ACTIVE',
  'PAST_DUE',
  'CANCELED',
  'INCOMPLETE',
  'PAUSED',
]);

export const updateAdminUserSchema = z.object({
  isSuspended: z.boolean().optional(),
  isPlatformAdmin: z.boolean().optional(),
});

export const updateAdminWorkspaceSchema = z.object({
  isSuspended: z.boolean().optional(),
  planId: planIdSchema.optional(),
  subscriptionStatus: subscriptionStatusSchema.optional(),
});

export const updateAdminPlatformSettingsSchema = z.object({
  registrationEnabled: z.boolean().optional(),
  emailVerificationRequired: z.boolean().optional(),
  maintenanceMode: z.boolean().optional(),
  defaultPlanId: planIdSchema.optional(),
  maxWorkspacesPerUser: z.number().int().min(1).max(1000).optional(),
  supportEmail: z.string().email().optional(),
});

export const adminAnalyticsQuerySchema = z.object({
  range: z.enum(['7D', '30D', '90D']).default('30D'),
});

export const adminUserListQuerySchema = z.object({
  search: z.string().min(1).optional(),
  role: z.enum(['admin', 'user']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
});

export const adminWorkspaceListQuerySchema = z.object({
  search: z.string().min(1).optional(),
  status: z.enum(['active', 'suspended']).optional(),
  planId: planIdSchema.optional(),
});

export const adminCampaignListQuerySchema = z.object({
  search: z.string().min(1).optional(),
  status: z
    .enum(['DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED'])
    .optional(),
});

export const adminEmailAccountListQuerySchema = z.object({
  search: z.string().min(1).optional(),
  status: z.enum(['PENDING', 'ACTIVE', 'DISCONNECTED', 'ERROR']).optional(),
  provider: z.enum(['GMAIL', 'MICROSOFT', 'SMTP']).optional(),
});

export const adminSubscriptionListQuerySchema = z.object({
  search: z.string().min(1).optional(),
  status: subscriptionStatusSchema.optional(),
  planId: planIdSchema.optional(),
});

export const adminPaymentListQuerySchema = z.object({
  search: z.string().min(1).optional(),
});

/**
 * All admin endpoints are protected at the controller level by
 * {@link PlatformAdminGuard}, which re-validates `isPlatformAdmin` against the
 * database on every request. Hiding navigation links in the web client is not
 * treated as an authorization boundary.
 */
@Controller('admin')
@UseGuards(PlatformAdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  async getStats(): Promise<ApiSuccess<AdminPlatformStats>> {
    const data = await this.adminService.getPlatformStats();
    return { data };
  }

  @Get('analytics')
  async getAnalytics(
    @Query(new ZodValidationPipe(adminAnalyticsQuerySchema))
    query: { range: AnalyticsDateRange },
  ): Promise<ApiSuccess<AdminAnalyticsResponse>> {
    const data = await this.adminService.getAnalytics(query.range);
    return { data };
  }

  @Get('users')
  async listUsers(
    @Query(new ZodValidationPipe(adminUserListQuerySchema))
    query: z.infer<typeof adminUserListQuerySchema>,
  ): Promise<ApiSuccess<AdminUserItem[]>> {
    const data = await this.adminService.listUsers(query);
    return { data };
  }

  @Get('users/:userId')
  async getUser(
    @Param('userId') userId: string,
  ): Promise<ApiSuccess<AdminUserDetail>> {
    const data = await this.adminService.getUserDetail(userId);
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
  async listWorkspaces(
    @Query(new ZodValidationPipe(adminWorkspaceListQuerySchema))
    query: z.infer<typeof adminWorkspaceListQuerySchema>,
  ): Promise<ApiSuccess<AdminWorkspaceItem[]>> {
    const data = await this.adminService.listWorkspaces(query);
    return { data };
  }

  @Get('workspaces/:workspaceId')
  async getWorkspace(
    @Param('workspaceId') workspaceId: string,
  ): Promise<ApiSuccess<AdminWorkspaceDetail>> {
    const data = await this.adminService.getWorkspaceDetail(workspaceId);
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

  @Get('campaigns')
  async listCampaigns(
    @Query(new ZodValidationPipe(adminCampaignListQuerySchema))
    query: z.infer<typeof adminCampaignListQuerySchema>,
  ): Promise<ApiSuccess<AdminCampaignItem[]>> {
    const data = await this.adminService.listCampaigns(query);
    return { data };
  }

  @Get('email-accounts')
  async listEmailAccounts(
    @Query(new ZodValidationPipe(adminEmailAccountListQuerySchema))
    query: z.infer<typeof adminEmailAccountListQuerySchema>,
  ): Promise<ApiSuccess<AdminEmailAccountItem[]>> {
    const data = await this.adminService.listEmailAccounts(query);
    return { data };
  }

  @Get('plans')
  async listPlans(): Promise<ApiSuccess<AdminPlanItem[]>> {
    const data = await this.adminService.listPlans();
    return { data };
  }

  @Get('subscriptions')
  async listSubscriptions(
    @Query(new ZodValidationPipe(adminSubscriptionListQuerySchema))
    query: z.infer<typeof adminSubscriptionListQuerySchema>,
  ): Promise<ApiSuccess<AdminSubscriptionItem[]>> {
    const data = await this.adminService.listSubscriptions(query);
    return { data };
  }

  @Get('payments')
  async listPayments(
    @Query(new ZodValidationPipe(adminPaymentListQuerySchema))
    query: z.infer<typeof adminPaymentListQuerySchema>,
  ): Promise<ApiSuccess<AdminPaymentItem[]>> {
    const data = await this.adminService.listPayments(query.search);
    return { data };
  }

  @Get('revenue')
  async getRevenue(): Promise<ApiSuccess<AdminRevenueOverview>> {
    const data = await this.adminService.getRevenueOverview();
    return { data };
  }

  @Get('system-logs')
  async listSystemLogs(): Promise<ApiSuccess<AdminSystemLogItem[]>> {
    const data = await this.adminService.listSystemLogs();
    return { data };
  }

  @Get('audit-logs')
  async listAuditLogs(): Promise<ApiSuccess<AdminAuditLogItem[]>> {
    const data = await this.adminService.listAuditLogs();
    return { data };
  }

  @Get('settings')
  async getSettings(): Promise<ApiSuccess<AdminPlatformSettings>> {
    const data = await this.adminService.getSettings();
    return { data };
  }

  @Patch('settings')
  async updateSettings(
    @CurrentUser() admin: AuthUser,
    @Body(new ZodValidationPipe(updateAdminPlatformSettingsSchema))
    dto: z.infer<typeof updateAdminPlatformSettingsSchema>,
  ): Promise<ApiSuccess<AdminPlatformSettings>> {
    const data = await this.adminService.updateSettings(admin.id, dto);
    return { data };
  }
}
