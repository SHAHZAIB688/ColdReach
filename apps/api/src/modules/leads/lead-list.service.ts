import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { LeadListItem } from '@coldreach/shared';

import { PrismaService } from '../../common/prisma/prisma.service.js';
import type { WorkspaceMembershipContext } from '../workspaces/workspace.decorators.js';
import type { CreateLeadListDto, UpdateLeadListDto } from './lead.schemas.js';

@Injectable()
export class LeadListService {
  constructor(private readonly prisma: PrismaService) {}

  async listLeadLists(workspaceId: string): Promise<LeadListItem[]> {
    const lists = await this.prisma.client.leadList.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        workspaceId: true,
        name: true,
        description: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { members: true },
        },
      },
    });

    return lists.map((list) => ({
      id: list.id,
      workspaceId: list.workspaceId,
      name: list.name,
      description: list.description,
      leadCount: list._count.members,
      createdAt: list.createdAt.toISOString(),
      updatedAt: list.updatedAt.toISOString(),
    }));
  }

  async createLeadList(
    actor: WorkspaceMembershipContext,
    dto: CreateLeadListDto,
  ): Promise<LeadListItem> {
    const existing = await this.prisma.client.leadList.findUnique({
      where: {
        workspaceId_name: {
          workspaceId: actor.workspaceId,
          name: dto.name,
        },
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(`A lead list named "${dto.name}" already exists.`);
    }

    const created = await this.prisma.client.$transaction(async (tx) => {
      const list = await tx.leadList.create({
        data: {
          workspaceId: actor.workspaceId,
          name: dto.name,
          description: dto.description ?? null,
        },
      });

      await tx.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'lead_list.created',
          entityType: 'LeadList',
          entityId: list.id,
          metadata: { name: list.name },
        },
      });

      return list;
    });

    return {
      id: created.id,
      workspaceId: created.workspaceId,
      name: created.name,
      description: created.description,
      leadCount: 0,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  }

  async updateLeadList(
    actor: WorkspaceMembershipContext,
    listId: string,
    dto: UpdateLeadListDto,
  ): Promise<LeadListItem> {
    const existing = await this.prisma.client.leadList.findUnique({
      where: { id_workspaceId: { id: listId, workspaceId: actor.workspaceId } },
      select: { id: true, name: true },
    });

    if (!existing) {
      throw new NotFoundException('Lead list not found.');
    }

    if (dto.name && dto.name !== existing.name) {
      const duplicate = await this.prisma.client.leadList.findUnique({
        where: {
          workspaceId_name: { workspaceId: actor.workspaceId, name: dto.name },
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictException(`A lead list named "${dto.name}" already exists.`);
      }
    }

    const updated = await this.prisma.client.leadList.update({
      where: { id_workspaceId: { id: listId, workspaceId: actor.workspaceId } },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
      },
      select: {
        id: true,
        workspaceId: true,
        name: true,
        description: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { members: true } },
      },
    });

    return {
      id: updated.id,
      workspaceId: updated.workspaceId,
      name: updated.name,
      description: updated.description,
      leadCount: updated._count.members,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async deleteLeadList(
    actor: WorkspaceMembershipContext,
    listId: string,
  ): Promise<{ message: string }> {
    const existing = await this.prisma.client.leadList.findUnique({
      where: { id_workspaceId: { id: listId, workspaceId: actor.workspaceId } },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Lead list not found.');
    }

    await this.prisma.client.$transaction([
      this.prisma.client.leadList.delete({
        where: { id_workspaceId: { id: listId, workspaceId: actor.workspaceId } },
      }),
      this.prisma.client.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'lead_list.deleted',
          entityType: 'LeadList',
          entityId: listId,
        },
      }),
    ]);

    return { message: 'Lead list deleted.' };
  }

  async addLeadsToList(
    actor: WorkspaceMembershipContext,
    listId: string,
    leadIds: string[],
  ): Promise<{ addedCount: number }> {
    const list = await this.prisma.client.leadList.findUnique({
      where: { id_workspaceId: { id: listId, workspaceId: actor.workspaceId } },
      select: { id: true },
    });
    if (!list) {
      throw new NotFoundException('Lead list not found.');
    }

    const uniqueLeadIds = Array.from(new Set(leadIds));
    const foundLeads = await this.prisma.client.lead.findMany({
      where: {
        workspaceId: actor.workspaceId,
        id: { in: uniqueLeadIds },
      },
      select: { id: true },
    });

    if (foundLeads.length !== uniqueLeadIds.length) {
      throw new BadRequestException('One or more leads do not belong to this workspace.');
    }

    const result = await this.prisma.client.leadListMember.createMany({
      data: uniqueLeadIds.map((leadId) => ({
        workspaceId: actor.workspaceId,
        leadListId: listId,
        leadId,
      })),
      skipDuplicates: true,
    });

    return { addedCount: result.count };
  }

  async removeLeadsFromList(
    actor: WorkspaceMembershipContext,
    listId: string,
    leadIds: string[],
  ): Promise<{ removedCount: number }> {
    const list = await this.prisma.client.leadList.findUnique({
      where: { id_workspaceId: { id: listId, workspaceId: actor.workspaceId } },
      select: { id: true },
    });
    if (!list) {
      throw new NotFoundException('Lead list not found.');
    }

    const result = await this.prisma.client.leadListMember.deleteMany({
      where: {
        workspaceId: actor.workspaceId,
        leadListId: listId,
        leadId: { in: Array.from(new Set(leadIds)) },
      },
    });

    return { removedCount: result.count };
  }
}
