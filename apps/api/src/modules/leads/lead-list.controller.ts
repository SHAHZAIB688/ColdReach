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
import { CurrentOwner, type OwnerContext } from '../owner/owner.decorators.js';
import { OwnerAuthGuard } from '../owner/owner.guards.js';
import { LeadListService } from './lead-list.service.js';
import {
  createLeadListSchema,
  manageListMembersSchema,
  updateLeadListSchema,
  type CreateLeadListDto,
  type ManageListMembersDto,
  type UpdateLeadListDto,
} from './lead.schemas.js';

@Controller('lead-lists')
@UseGuards(OwnerAuthGuard)
export class LeadListController {
  constructor(private readonly leadListService: LeadListService) {}

  @Get()
  async listLeadLists(
    @CurrentOwner() owner: OwnerContext,
  ): Promise<ApiSuccess<LeadListItem[]>> {
    const data = await this.leadListService.listLeadLists(owner.workspaceId);
    return { data };
  }

  @Post()
  async createLeadList(
    @CurrentOwner() owner: OwnerContext,
    @Body(new ZodValidationPipe(createLeadListSchema)) dto: CreateLeadListDto,
  ): Promise<ApiSuccess<LeadListItem>> {
    const data = await this.leadListService.createLeadList(owner, dto);
    return { data };
  }

  @Patch(':listId')
  async updateLeadList(
    @CurrentOwner() owner: OwnerContext,
    @Param('listId') listId: string,
    @Body(new ZodValidationPipe(updateLeadListSchema)) dto: UpdateLeadListDto,
  ): Promise<ApiSuccess<LeadListItem>> {
    const data = await this.leadListService.updateLeadList(owner, listId, dto);
    return { data };
  }

  @Delete(':listId')
  async deleteLeadList(
    @CurrentOwner() owner: OwnerContext,
    @Param('listId') listId: string,
  ): Promise<ApiSuccess<{ message: string }>> {
    const data = await this.leadListService.deleteLeadList(owner, listId);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':listId/members')
  async addLeads(
    @CurrentOwner() owner: OwnerContext,
    @Param('listId') listId: string,
    @Body(new ZodValidationPipe(manageListMembersSchema)) dto: ManageListMembersDto,
  ): Promise<ApiSuccess<{ addedCount: number }>> {
    const data = await this.leadListService.addLeadsToList(owner, listId, dto.leadIds);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Delete(':listId/members')
  async removeLeads(
    @CurrentOwner() owner: OwnerContext,
    @Param('listId') listId: string,
    @Body(new ZodValidationPipe(manageListMembersSchema)) dto: ManageListMembersDto,
  ): Promise<ApiSuccess<{ removedCount: number }>> {
    const data = await this.leadListService.removeLeadsFromList(
      owner,
      listId,
      dto.leadIds,
    );
    return { data };
  }
}
