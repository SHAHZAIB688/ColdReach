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
import { CurrentOwner, type OwnerContext } from '../owner/owner.decorators.js';
import { OwnerAuthGuard } from '../owner/owner.guards.js';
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

@Controller('leads')
@UseGuards(OwnerAuthGuard)
export class LeadController {
  constructor(private readonly leadService: LeadService) {}

  @Get()
  async listLeads(
    @CurrentOwner() owner: OwnerContext,
    @Query(new ZodValidationPipe(listLeadsQuerySchema)) query: ListLeadsQueryDto,
  ): Promise<PaginatedResponse<LeadItem>> {
    return this.leadService.listLeads(owner.workspaceId, query);
  }

  @Get('export')
  async exportCsv(
    @CurrentOwner() owner: OwnerContext,
    @Query(new ZodValidationPipe(listLeadsQuerySchema)) query: ListLeadsQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    const csv = await this.leadService.exportCsv(owner.workspaceId, query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="coldreach-leads.csv"');
    res.send(csv);
  }

  @Get(':leadId')
  async getLead(
    @CurrentOwner() owner: OwnerContext,
    @Param('leadId') leadId: string,
  ): Promise<ApiSuccess<LeadItem>> {
    const data = await this.leadService.getLead(owner.workspaceId, leadId);
    return { data };
  }

  @Post()
  async createLead(
    @CurrentOwner() owner: OwnerContext,
    @Body(new ZodValidationPipe(createLeadSchema)) dto: CreateLeadDto,
  ): Promise<ApiSuccess<LeadItem>> {
    const data = await this.leadService.createLead(owner, dto);
    return { data };
  }

  @Patch(':leadId')
  async updateLead(
    @CurrentOwner() owner: OwnerContext,
    @Param('leadId') leadId: string,
    @Body(new ZodValidationPipe(updateLeadSchema)) dto: UpdateLeadDto,
  ): Promise<ApiSuccess<LeadItem>> {
    const data = await this.leadService.updateLead(owner, leadId, dto);
    return { data };
  }

  @Delete(':leadId')
  async deleteLead(
    @CurrentOwner() owner: OwnerContext,
    @Param('leadId') leadId: string,
  ): Promise<ApiSuccess<{ message: string }>> {
    const data = await this.leadService.deleteLead(owner, leadId);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('import/preview')
  previewCsv(
    @Body(new ZodValidationPipe(csvPreviewSchema)) dto: CsvPreviewDto,
  ): ApiSuccess<CsvImportPreviewResponse> {
    const data = this.leadService.previewCsv(dto);
    return { data };
  }

  @HttpCode(HttpStatus.OK)
  @Post('import/commit')
  async importCsv(
    @CurrentOwner() owner: OwnerContext,
    @Body(new ZodValidationPipe(csvImportSchema)) dto: CsvImportDto,
  ): Promise<ApiSuccess<CsvImportSummary>> {
    const data = await this.leadService.importCsv(owner, dto);
    return { data };
  }
}
