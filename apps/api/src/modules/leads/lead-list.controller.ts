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
import type { ApiSuccess, LeadListItem } from '@coldreach/shared';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import {
  CurrentMembership,
  WorkspaceRoles,
  type WorkspaceMembershipContext,
} from '../workspaces/workspace.decorators.js';
import {
  WorkspaceMemberGuard,
  WorkspaceRolesGuard,
} from '../workspaces/workspace.guards.js';
import { LeadListService } from './lead-list.service.js';
import {
  createLeadListSchema,
  manageListMembersSchema,
  updateLeadListSchema,
  type CreateLeadListDto,
  type ManageListMembersDto,
  type UpdateLeadListDto,
} from './lead.schemas.js';

@Controller('workspaces/:workspaceId/lead-lists')
@UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
export class LeadListController {
  constructor(private readonly leadListService: LeadListService) {}

  @Get()
  async listLeadLists(
    @CurrentMembership() membership: WorkspaceMembershipContext,
  ): Promise<ApiSuccess<LeadListItem[]>> {
    const data = await this.leadListService.listLeadLists(membership.workspaceId);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Post()
  async createLeadList(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(createLeadListSchema)) dto: CreateLeadListDto,
  ): Promise<ApiSuccess<LeadListItem>> {
    const data = await this.leadListService.createLeadList(membership, dto);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Patch(':listId')
  async updateLeadList(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('listId') listId: string,
    @Body(new ZodValidationPipe(updateLeadListSchema)) dto: UpdateLeadListDto,
  ): Promise<ApiSuccess<LeadListItem>> {
    const data = await this.leadListService.updateLeadList(membership, listId, dto);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Delete(':listId')
  async deleteLeadList(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('listId') listId: string,
  ): Promise<ApiSuccess<{ message: string }>> {
    const data = await this.leadListService.deleteLeadList(membership, listId);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post(':listId/members')
  async addLeads(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('listId') listId: string,
    @Body(new ZodValidationPipe(manageListMembersSchema)) dto: ManageListMembersDto,
  ): Promise<ApiSuccess<{ addedCount: number }>> {
    const data = await this.leadListService.addLeadsToList(
      membership,
      listId,
      dto.leadIds,
    );
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Delete(':listId/members')
  async removeLeads(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('listId') listId: string,
    @Body(new ZodValidationPipe(manageListMembersSchema)) dto: ManageListMembersDto,
  ): Promise<ApiSuccess<{ removedCount: number }>> {
    const data = await this.leadListService.removeLeadsFromList(
      membership,
      listId,
      dto.leadIds,
    );
    return { data };
  }
}
