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
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type {
  ApiSuccess,
  CsvImportPreviewResponse,
  CsvImportSummary,
  LeadItem,
  PaginatedResponse,
} from '@coldreach/shared';
import type { Response } from 'express';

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
import {
  createLeadSchema,
  csvImportSchema,
  csvPreviewSchema,
  listLeadsQuerySchema,
  updateLeadSchema,
  type CreateLeadDto,
  type CsvImportDto,
  type CsvPreviewDto,
  type ListLeadsQueryDto,
  type UpdateLeadDto,
} from './lead.schemas.js';
import { LeadService } from './lead.service.js';

@Controller('workspaces/:workspaceId/leads')
@UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
export class LeadController {
  constructor(private readonly leadService: LeadService) {}

  @Get()
  async listLeads(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Query(new ZodValidationPipe(listLeadsQuerySchema)) query: ListLeadsQueryDto,
  ): Promise<PaginatedResponse<LeadItem>> {
    return this.leadService.listLeads(membership.workspaceId, query);
  }

  @Get('export')
  async exportCsv(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Query(new ZodValidationPipe(listLeadsQuerySchema)) query: ListLeadsQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    const csv = await this.leadService.exportCsv(membership.workspaceId, query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="coldreach-leads.csv"');
    res.send(csv);
  }

  @Get(':leadId')
  async getLead(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('leadId') leadId: string,
  ): Promise<ApiSuccess<LeadItem>> {
    const data = await this.leadService.getLead(membership.workspaceId, leadId);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Post()
  async createLead(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(createLeadSchema)) dto: CreateLeadDto,
  ): Promise<ApiSuccess<LeadItem>> {
    const data = await this.leadService.createLead(membership, dto);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Patch(':leadId')
  async updateLead(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('leadId') leadId: string,
    @Body(new ZodValidationPipe(updateLeadSchema)) dto: UpdateLeadDto,
  ): Promise<ApiSuccess<LeadItem>> {
    const data = await this.leadService.updateLead(membership, leadId, dto);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @Delete(':leadId')
  async deleteLead(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Param('leadId') leadId: string,
  ): Promise<ApiSuccess<{ message: string }>> {
    const data = await this.leadService.deleteLead(membership, leadId);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post('import/preview')
  previewCsv(
    @Body(new ZodValidationPipe(csvPreviewSchema)) dto: CsvPreviewDto,
  ): ApiSuccess<CsvImportPreviewResponse> {
    const data = this.leadService.previewCsv(dto);
    return { data };
  }

  @WorkspaceRoles('OWNER', 'ADMIN', 'MEMBER')
  @HttpCode(HttpStatus.OK)
  @Post('import/commit')
  async importCsv(
    @CurrentMembership() membership: WorkspaceMembershipContext,
    @Body(new ZodValidationPipe(csvImportSchema)) dto: CsvImportDto,
  ): Promise<ApiSuccess<CsvImportSummary>> {
    const data = await this.leadService.importCsv(membership, dto);
    return { data };
  }
}
