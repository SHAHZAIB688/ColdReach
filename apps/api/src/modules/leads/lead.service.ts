import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@coldreach/database';
import type {
  CsvImportPreviewResponse,
  CsvImportRowError,
  CsvImportSummary,
  LeadItem,
  LeadStatus,
  LeadVerificationStatus,
  PaginatedResponse,
} from '@coldreach/shared';

import { normalizeEmail } from '../../common/crypto/token.util.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { EntitlementService } from '../billing/entitlement.service.js';
import type { WorkspaceMembershipContext } from '../workspaces/workspace.decorators.js';
import { parseCsv, serializeCsv, suggestColumnMapping } from './csv.util.js';
import {
  createLeadSchema,
  type CreateLeadDto,
  type CsvImportDto,
  type CsvPreviewDto,
  type ListLeadsQueryDto,
  type UpdateLeadDto,
} from './lead.schemas.js';

const CSV_BATCH_SIZE = 500;
const EXPORT_MAX_ROWS = 10_000;

function normalizeTags(tags?: string[]): string[] {
  if (!tags || tags.length === 0) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const tag of tags) {
    const trimmed = tag.trim();
    if (trimmed.length > 0 && !seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      result.push(trimmed);
    }
  }
  return result;
}

const leadSelect = {
  id: true,
  workspaceId: true,
  email: true,
  firstName: true,
  lastName: true,
  companyName: true,
  jobTitle: true,
  website: true,
  country: true,
  linkedinUrl: true,
  status: true,
  verificationStatus: true,
  tags: true,
  customFields: true,
  lastContactedAt: true,
  createdAt: true,
  updatedAt: true,
  listMemberships: {
    select: {
      leadList: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  },
} satisfies Prisma.LeadSelect;

type SelectedLead = Prisma.LeadGetPayload<{ select: typeof leadSelect }>;

@Injectable()
export class LeadService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly entitlement?: EntitlementService,
  ) {}

  private mapLead(row: SelectedLead): LeadItem {
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName,
      companyName: row.companyName,
      jobTitle: row.jobTitle,
      website: row.website,
      country: row.country,
      linkedinUrl: row.linkedinUrl,
      status: row.status as LeadStatus,
      verificationStatus: row.verificationStatus as LeadVerificationStatus,
      tags: row.tags,
      customFields:
        (row.customFields as Record<string, string | number | boolean | null> | null) ??
        null,
      lists: row.listMemberships.map((m) => ({
        id: m.leadList.id,
        name: m.leadList.name,
      })),
      lastContactedAt: row.lastContactedAt ? row.lastContactedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private buildWhere(
    workspaceId: string,
    query: Pick<
      ListLeadsQueryDto,
      'search' | 'status' | 'verificationStatus' | 'country' | 'tag' | 'listId'
    >,
  ): Prisma.LeadWhereInput {
    const where: Prisma.LeadWhereInput = { workspaceId };

    if (query.status) {
      where.status = query.status;
    }
    if (query.verificationStatus) {
      where.verificationStatus = query.verificationStatus;
    }
    if (query.country) {
      where.country = { equals: query.country, mode: 'insensitive' };
    }
    if (query.tag) {
      where.tags = { has: query.tag };
    }
    if (query.listId) {
      where.listMemberships = {
        some: {
          workspaceId,
          leadListId: query.listId,
        },
      };
    }
    if (query.search && query.search.length > 0) {
      where.OR = [
        { email: { contains: query.search, mode: 'insensitive' } },
        { firstName: { contains: query.search, mode: 'insensitive' } },
        { lastName: { contains: query.search, mode: 'insensitive' } },
        { companyName: { contains: query.search, mode: 'insensitive' } },
        { jobTitle: { contains: query.search, mode: 'insensitive' } },
        { website: { contains: query.search, mode: 'insensitive' } },
        { country: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    return where;
  }

  private async validateWorkspaceListIds(
    workspaceId: string,
    listIds: string[],
  ): Promise<string[]> {
    const uniqueIds = Array.from(new Set(listIds));
    if (uniqueIds.length === 0) return [];

    const existing = await this.prisma.client.leadList.findMany({
      where: {
        workspaceId,
        id: { in: uniqueIds },
      },
      select: { id: true },
    });

    if (existing.length !== uniqueIds.length) {
      throw new BadRequestException('One or more lead lists do not belong to this workspace.');
    }

    return uniqueIds;
  }

  async listLeads(
    workspaceId: string,
    query: ListLeadsQueryDto,
  ): Promise<PaginatedResponse<LeadItem>> {
    const where = this.buildWhere(workspaceId, query);
    const skip = (query.page - 1) * query.pageSize;

    const [totalItems, rows] = await Promise.all([
      this.prisma.client.lead.count({ where }),
      this.prisma.client.lead.findMany({
        where,
        select: leadSelect,
        orderBy: { [query.sortBy]: query.sortOrder },
        skip,
        take: query.pageSize,
      }),
    ]);

    return {
      data: rows.map((row) => this.mapLead(row)),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / query.pageSize)),
      },
    };
  }

  async getLead(workspaceId: string, leadId: string): Promise<LeadItem> {
    const lead = await this.prisma.client.lead.findUnique({
      where: { id_workspaceId: { id: leadId, workspaceId } },
      select: leadSelect,
    });

    if (!lead) {
      throw new NotFoundException('Lead not found.');
    }

    return this.mapLead(lead);
  }

  async createLead(
    actor: WorkspaceMembershipContext,
    dto: CreateLeadDto,
  ): Promise<LeadItem> {
    if (this.entitlement) {
      await this.entitlement.assertWithinLimit(actor.workspaceId, 'leads', 1);
    }
    const email = normalizeEmail(dto.email);
    const existing = await this.prisma.client.lead.findUnique({
      where: { workspaceId_email: { workspaceId: actor.workspaceId, email } },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(`A lead with email "${email}" already exists in this workspace.`);
    }

    const validListIds = dto.listIds
      ? await this.validateWorkspaceListIds(actor.workspaceId, dto.listIds)
      : [];

    const tags = normalizeTags(dto.tags);

    const created = await this.prisma.client.$transaction(async (tx) => {
      const lead = await tx.lead.create({
        data: {
          workspaceId: actor.workspaceId,
          email,
          firstName: dto.firstName ?? null,
          lastName: dto.lastName ?? null,
          companyName: dto.companyName ?? null,
          jobTitle: dto.jobTitle ?? null,
          website: dto.website ?? null,
          country: dto.country ?? null,
          linkedinUrl: dto.linkedinUrl ?? null,
          status: dto.status ?? 'NEW',
          verificationStatus: dto.verificationStatus ?? 'UNVERIFIED',
          tags,
          ...(dto.customFields !== undefined
            ? { customFields: dto.customFields as Prisma.InputJsonValue }
            : {}),
          ...(validListIds.length > 0
            ? {
                listMemberships: {
                  create: validListIds.map((leadListId) => ({
                    workspaceId: actor.workspaceId,
                    leadListId,
                  })),
                },
              }
            : {}),
        },
        select: leadSelect,
      });

      await tx.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'lead.created',
          entityType: 'Lead',
          entityId: lead.id,
          metadata: { email: lead.email },
        },
      });

      return lead;
    });

    return this.mapLead(created);
  }

  async updateLead(
    actor: WorkspaceMembershipContext,
    leadId: string,
    dto: UpdateLeadDto,
  ): Promise<LeadItem> {
    const existing = await this.prisma.client.lead.findUnique({
      where: { id_workspaceId: { id: leadId, workspaceId: actor.workspaceId } },
      select: { id: true, email: true },
    });

    if (!existing) {
      throw new NotFoundException('Lead not found.');
    }

    let nextEmail: string | undefined;
    if (dto.email !== undefined) {
      nextEmail = normalizeEmail(dto.email);
      if (nextEmail !== existing.email) {
        const duplicate = await this.prisma.client.lead.findUnique({
          where: {
            workspaceId_email: { workspaceId: actor.workspaceId, email: nextEmail },
          },
          select: { id: true },
        });
        if (duplicate) {
          throw new ConflictException(
            `A lead with email "${nextEmail}" already exists in this workspace.`,
          );
        }
      }
    }

    const validListIds =
      dto.listIds !== undefined
        ? await this.validateWorkspaceListIds(actor.workspaceId, dto.listIds)
        : undefined;

    const updated = await this.prisma.client.$transaction(async (tx) => {
      if (validListIds !== undefined) {
        await tx.leadListMember.deleteMany({
          where: { workspaceId: actor.workspaceId, leadId },
        });
        if (validListIds.length > 0) {
          await tx.leadListMember.createMany({
            data: validListIds.map((leadListId) => ({
              workspaceId: actor.workspaceId,
              leadListId,
              leadId,
            })),
            skipDuplicates: true,
          });
        }
      }

      const lead = await tx.lead.update({
        where: { id_workspaceId: { id: leadId, workspaceId: actor.workspaceId } },
        data: {
          ...(nextEmail !== undefined ? { email: nextEmail } : {}),
          ...(dto.firstName !== undefined ? { firstName: dto.firstName } : {}),
          ...(dto.lastName !== undefined ? { lastName: dto.lastName } : {}),
          ...(dto.companyName !== undefined ? { companyName: dto.companyName } : {}),
          ...(dto.jobTitle !== undefined ? { jobTitle: dto.jobTitle } : {}),
          ...(dto.website !== undefined ? { website: dto.website } : {}),
          ...(dto.country !== undefined ? { country: dto.country } : {}),
          ...(dto.linkedinUrl !== undefined ? { linkedinUrl: dto.linkedinUrl } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.verificationStatus !== undefined
            ? { verificationStatus: dto.verificationStatus }
            : {}),
          ...(dto.tags !== undefined ? { tags: normalizeTags(dto.tags) } : {}),
          ...(dto.customFields !== undefined
            ? { customFields: dto.customFields as Prisma.InputJsonValue }
            : {}),
        },
        select: leadSelect,
      });

      await tx.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'lead.updated',
          entityType: 'Lead',
          entityId: lead.id,
        },
      });

      return lead;
    });

    return this.mapLead(updated);
  }

  async deleteLead(
    actor: WorkspaceMembershipContext,
    leadId: string,
  ): Promise<{ message: string }> {
    const existing = await this.prisma.client.lead.findUnique({
      where: { id_workspaceId: { id: leadId, workspaceId: actor.workspaceId } },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Lead not found.');
    }

    await this.prisma.client.$transaction([
      this.prisma.client.lead.delete({
        where: { id_workspaceId: { id: leadId, workspaceId: actor.workspaceId } },
      }),
      this.prisma.client.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'lead.deleted',
          entityType: 'Lead',
          entityId: leadId,
        },
      }),
    ]);

    return { message: 'Lead deleted.' };
  }

  previewCsv(dto: CsvPreviewDto): CsvImportPreviewResponse {
    let parsed;
    try {
      parsed = parseCsv(dto.csvContent);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Invalid CSV file.',
      );
    }

    return {
      headers: parsed.headers,
      suggestedMapping: suggestColumnMapping(parsed.headers),
      sampleRows: parsed.rows.slice(0, 10),
      totalRows: parsed.rows.length,
    };
  }

  async importCsv(
    actor: WorkspaceMembershipContext,
    dto: CsvImportDto,
  ): Promise<CsvImportSummary> {
    let parsed;
    try {
      parsed = parseCsv(dto.csvContent);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Invalid CSV file.',
      );
    }

    const hasEmailColumn = Object.values(dto.mapping).includes('email');
    if (!hasEmailColumn) {
      throw new BadRequestException('Column mapping must include an email field.');
    }

    if (dto.listId) {
      await this.validateWorkspaceListIds(actor.workspaceId, [dto.listId]);
    }

    const errors: CsvImportRowError[] = [];
    const duplicateEmailsSet = new Set<string>();
    const seenInFile = new Set<string>();
    const validCandidates: Array<{
      rowNumber: number;
      email: string;
      data: Prisma.LeadCreateManyInput;
    }> = [];

    let duplicateInFileCount = 0;

    for (let idx = 0; idx < parsed.rows.length; idx += 1) {
      const row = parsed.rows[idx]!;
      const rowNumber = idx + 2; // 1-based CSV line including header row
      const rawLead: Record<string, unknown> = {};
      const customFields: Record<string, string> = {};

      for (const [header, target] of Object.entries(dto.mapping)) {
        const value = row[header] ?? '';
        if (target === 'ignore' || value.length === 0) continue;

        if (target === 'custom') {
          customFields[header] = value;
        } else if (target === 'tags') {
          rawLead.tags = value
            .split(/[,;|]/)
            .map((t) => t.trim())
            .filter(Boolean);
        } else if (target === 'status') {
          rawLead.status = value.toUpperCase();
        } else if (target === 'verificationStatus') {
          rawLead.verificationStatus = value.toUpperCase();
        } else {
          rawLead[target] = value;
        }
      }

      const rawEmail = typeof rawLead.email === 'string' ? rawLead.email : '';
      const validation = createLeadSchema.safeParse({
        ...rawLead,
        ...(Object.keys(customFields).length > 0 ? { customFields } : {}),
      });

      if (!validation.success) {
        const issue = validation.error.issues[0];
        errors.push({
          rowNumber,
          ...(rawEmail ? { email: rawEmail } : {}),
          reason: issue
            ? `${issue.path.join('.') || 'row'}: ${issue.message}`
            : 'Invalid row data.',
        });
        continue;
      }

      const normalizedEmail = normalizeEmail(validation.data.email);
      if (seenInFile.has(normalizedEmail)) {
        duplicateInFileCount += 1;
        duplicateEmailsSet.add(normalizedEmail);
        continue;
      }
      seenInFile.add(normalizedEmail);

      validCandidates.push({
        rowNumber,
        email: normalizedEmail,
        data: {
          workspaceId: actor.workspaceId,
          email: normalizedEmail,
          firstName: validation.data.firstName ?? null,
          lastName: validation.data.lastName ?? null,
          companyName: validation.data.companyName ?? null,
          jobTitle: validation.data.jobTitle ?? null,
          website: validation.data.website ?? null,
          country: validation.data.country ?? null,
          linkedinUrl: validation.data.linkedinUrl ?? null,
          status: validation.data.status ?? 'NEW',
          verificationStatus: validation.data.verificationStatus ?? 'UNVERIFIED',
          tags: normalizeTags(validation.data.tags),
          ...(validation.data.customFields
            ? { customFields: validation.data.customFields as Prisma.InputJsonValue }
            : {}),
        },
      });
    }

    // Check existing workspace duplicates in batches
    const existingEmails = new Set<string>();
    for (let i = 0; i < validCandidates.length; i += CSV_BATCH_SIZE) {
      const emailBatch = validCandidates.slice(i, i + CSV_BATCH_SIZE).map((c) => c.email);
      const found = await this.prisma.client.lead.findMany({
        where: {
          workspaceId: actor.workspaceId,
          email: { in: emailBatch },
        },
        select: { email: true },
      });
      for (const item of found) {
        existingEmails.add(item.email);
      }
    }

    const toInsert: Prisma.LeadCreateManyInput[] = [];
    let duplicateInWorkspaceCount = 0;

    for (const candidate of validCandidates) {
      if (existingEmails.has(candidate.email)) {
        duplicateInWorkspaceCount += 1;
        duplicateEmailsSet.add(candidate.email);
        continue;
      }
      toInsert.push(candidate.data);
    }

    if (this.entitlement && toInsert.length > 0) {
      await this.entitlement.assertWithinLimit(
        actor.workspaceId,
        'leads',
        toInsert.length,
      );
    }

    let importedCount = 0;
    for (let i = 0; i < toInsert.length; i += CSV_BATCH_SIZE) {
      const batch = toInsert.slice(i, i + CSV_BATCH_SIZE);
      const result = await this.prisma.client.lead.createMany({
        data: batch,
        skipDuplicates: true,
      });
      importedCount += result.count;

      if (dto.listId) {
        const batchEmails = batch.map((b) => b.email);
        const insertedLeads = await this.prisma.client.lead.findMany({
          where: {
            workspaceId: actor.workspaceId,
            email: { in: batchEmails },
          },
          select: { id: true },
        });
        if (insertedLeads.length > 0) {
          await this.prisma.client.leadListMember.createMany({
            data: insertedLeads.map((lead) => ({
              workspaceId: actor.workspaceId,
              leadListId: dto.listId!,
              leadId: lead.id,
            })),
            skipDuplicates: true,
          });
        }
      }
    }

    await this.prisma.client.auditLog.create({
      data: {
        workspaceId: actor.workspaceId,
        actorUserId: actor.userId,
        workspaceMemberId: actor.id,
        action: 'lead.csv_imported',
        entityType: 'Lead',
        metadata: {
          totalRows: parsed.rows.length,
          importedCount,
          duplicateInFileCount,
          duplicateInWorkspaceCount,
          invalidCount: errors.length,
        },
      },
    });

    return {
      totalRows: parsed.rows.length,
      importedCount,
      duplicateInFileCount,
      duplicateInWorkspaceCount,
      invalidCount: errors.length,
      errors: errors.slice(0, 100),
      duplicateEmails: Array.from(duplicateEmailsSet).slice(0, 50),
    };
  }

  async exportCsv(
    workspaceId: string,
    query: ListLeadsQueryDto,
  ): Promise<string> {
    const where = this.buildWhere(workspaceId, query);
    const leads = await this.prisma.client.lead.findMany({
      where,
      select: leadSelect,
      orderBy: { [query.sortBy]: query.sortOrder },
      take: EXPORT_MAX_ROWS,
    });

    const headers = [
      'email',
      'firstName',
      'lastName',
      'companyName',
      'jobTitle',
      'website',
      'country',
      'linkedinUrl',
      'status',
      'verificationStatus',
      'tags',
      'customFields',
      'createdAt',
    ];

    const rows = leads.map((lead) => ({
      email: lead.email,
      firstName: lead.firstName ?? '',
      lastName: lead.lastName ?? '',
      companyName: lead.companyName ?? '',
      jobTitle: lead.jobTitle ?? '',
      website: lead.website ?? '',
      country: lead.country ?? '',
      linkedinUrl: lead.linkedinUrl ?? '',
      status: lead.status,
      verificationStatus: lead.verificationStatus,
      tags: lead.tags.join('; '),
      customFields: lead.customFields ? JSON.stringify(lead.customFields) : '',
      createdAt: lead.createdAt.toISOString(),
    }));

    return serializeCsv(headers, rows);
  }
}
