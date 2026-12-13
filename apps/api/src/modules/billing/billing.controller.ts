import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  ApiSuccess,
  AuthUser,
  CreateCheckoutResponse,
  CreatePortalResponse,
  WorkspaceBillingOverview,
  WorkspaceSubscriptionItem,
} from '@coldreach/shared';
import { z } from 'zod';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { CurrentUser } from '../auth/auth.decorators.js';
import {
  CurrentMembership,
  WorkspaceRoles,
  type WorkspaceMembershipContext,
} from '../workspaces/workspace.decorators.js';
import {
  WorkspaceMemberGuard,
  WorkspaceRolesGuard,
} from '../workspaces/workspace.guards.js';
import { BillingService } from './billing.service.js';

export const createCheckoutSchema = z.object({
  planId: z.enum(['starter', 'pro', 'business']),
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
});

export const updateSubscriptionSchema = z.object({
  planId: z.enum(['free', 'starter', 'pro', 'business']),
});

export const cancelSubscriptionSchema = z.object({
  immediate: z.boolean().optional(),
});

@Controller('workspaces/:workspaceId/billing')
@UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get()
  async getOverview(
    @CurrentMembership() membership: WorkspaceMembershipContext,
  ): Promise<ApiSuccess<WorkspaceBillingOverview>> {
    const data = await this.billingService.getBillingOverview(
      membership.workspaceId,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN')
  @HttpCode(HttpStatus.OK)
  @Post('checkout')
  async createCheckout(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createCheckoutSchema))
    dto: z.infer<typeof createCheckoutSchema>,
  ): Promise<ApiSuccess<CreateCheckoutResponse>> {
    const data = await this.billingService.createCheckout(
      membership,
      user.email,
      dto,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN')
  @HttpCode(HttpStatus.OK)
  @Post('portal')
  async createPortal(
    @CurrentMembership() membership: WorkspaceMembershipContext,
  ): Promise<ApiSuccess<CreatePortalResponse>> {
    const data = await this.billingService.createPortal(membership);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN')
  @Patch('subscription')
  async updateSubscription(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(updateSubscriptionSchema))
    dto: z.infer<typeof updateSubscriptionSchema>,
  ): Promise<ApiSuccess<WorkspaceSubscriptionItem>> {
    const data = await this.billingService.updateSubscription(membership, dto);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN')
  @HttpCode(HttpStatus.OK)
  @Post('cancel')
  async cancelSubscription(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(cancelSubscriptionSchema))
    dto: z.infer<typeof cancelSubscriptionSchema>,
  ): Promise<ApiSuccess<WorkspaceSubscriptionItem>> {
    const data = await this.billingService.cancelSubscription(membership, dto);
    return { data };
  }
}
