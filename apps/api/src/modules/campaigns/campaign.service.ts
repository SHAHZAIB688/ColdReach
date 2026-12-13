import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@coldreach/database';
import {
  QUEUE_NAMES,
  type CampaignDetailItem,
  type CampaignLaunchResult,
  type CampaignStatus,
  type CampaignSummaryItem,
  type EmailJobItem,
  type EmailSendJobPayload,
  type PreviewEmailResponse,
  type ScheduledEmailJobPayload,
  type SequenceStepItem,
} from '@coldreach/shared';
import type { Queue } from 'bullmq';

import { PrismaService } from '../../common/prisma/prisma.service.js';
import { EntitlementService } from '../billing/entitlement.service.js';
import { SendingService } from '../sending/sending.service.js';
import type { WorkspaceMembershipContext } from '../workspaces/workspace.decorators.js';
import type {
  CreateCampaignDto,
  PreviewEmailDto,
  SendTestEmailDto,
  UpdateCampaignDto,
} from './campaign.schemas.js';
import {
  renderPersonalizationTemplate,
  type PersonalizationContext,
} from './personalization.util.js';

const campaignSummarySelect = {
  id: true,
  workspaceId: true,
  name: true,
  status: true,
  leadListId: true,
  emailAccountId: true,
  sendingWindowStart: true,
  sendingWindowEnd: true,
  sendingTimezone: true,
  sendingDays: true,
  dailyLimit: true,
  scheduledAt: true,
  startedAt: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  leadList: { select: { name: true } },
  emailAccount: { select: { emailAddress: true } },
  sequence: {
    select: {
      id: true,
      steps: {
        orderBy: { position: 'asc' },
        select: {
          id: true,
          position: true,
          delayDays: true,
          subject: true,
          bodyText: true,
          bodyHtml: true,
          enabled: true,
        },
      },
    },
  },
  _count: { select: { leads: true } },
} satisfies Prisma.CampaignSelect;

type SelectedCampaign = Prisma.CampaignGetPayload<{
  select: typeof campaignSummarySelect;
}>;

@Injectable()
export class CampaignService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sendingService: SendingService,
    @InjectQueue(QUEUE_NAMES.EMAIL_SENDING)
    private readonly emailSendingQueue: Queue<EmailSendJobPayload>,
    @InjectQueue(QUEUE_NAMES.SCHEDULED_EMAILS)
    private readonly scheduledEmailsQueue: Queue<ScheduledEmailJobPayload>,
    @Optional() private readonly entitlement?: EntitlementService,
  ) {}

  private mapSummary(
    row: SelectedCampaign,
    counts: { sentCount: number; repliedCount: number } = {
      sentCount: 0,
      repliedCount: 0,
    },
  ): CampaignSummaryItem {
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      name: row.name,
      status: row.status as CampaignStatus,
      leadListId: row.leadListId,
      leadListName: row.leadList?.name ?? null,
      emailAccountId: row.emailAccountId,
      emailAccountAddress: row.emailAccount?.emailAddress ?? null,
      sendingWindowStart: row.sendingWindowStart,
      sendingWindowEnd: row.sendingWindowEnd,
      sendingTimezone: row.sendingTimezone,
      sendingDays: row.sendingDays,
      dailyLimit: row.dailyLimit,
      scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
      startedAt: row.startedAt ? row.startedAt.toISOString() : null,
      completedAt: row.completedAt ? row.completedAt.toISOString() : null,
      stepCount: row.sequence?.steps.length ?? 0,
      leadCount: row._count.leads,
      sentCount: counts.sentCount,
      repliedCount: counts.repliedCount,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private mapDetail(
    row: SelectedCampaign,
    counts: { sentCount: number; repliedCount: number } = {
      sentCount: 0,
      repliedCount: 0,
    },
  ): CampaignDetailItem {
    const steps: SequenceStepItem[] = (row.sequence?.steps ?? []).map((s) => ({
      id: s.id,
      position: s.position,
      delayDays: s.delayDays,
      subject: s.subject,
      bodyText: s.bodyText,
      bodyHtml: s.bodyHtml,
      enabled: s.enabled,
    }));

    return {
      ...this.mapSummary(row, counts),
      steps,
    };
  }

  private async getCampaignCounts(
    workspaceId: string,
    campaignId: string,
  ): Promise<{ sentCount: number; repliedCount: number }> {
    const [sentCount, repliedCount] = await Promise.all([
      this.prisma.client.emailJob.count({
        where: { workspaceId, campaignId, status: 'SENT' },
      }),
      this.prisma.client.campaignLead.count({
        where: { workspaceId, campaignId, status: 'REPLIED' },
      }),
    ]);
    return { sentCount, repliedCount };
  }

  private async validateWorkspaceReferences(
    workspaceId: string,
    leadListId?: string | null,
    emailAccountId?: string | null,
  ): Promise<void> {
    if (leadListId) {
      const list = await this.prisma.client.leadList.findUnique({
        where: { id_workspaceId: { id: leadListId, workspaceId } },
        select: { id: true },
      });
      if (!list) {
        throw new BadRequestException('Selected lead list does not belong to this workspace.');
      }
    }

    if (emailAccountId) {
      const account = await this.prisma.client.emailAccount.findUnique({
        where: { id_workspaceId: { id: emailAccountId, workspaceId } },
        select: { id: true },
      });
      if (!account) {
        throw new BadRequestException(
          'Selected email account does not belong to this workspace.',
        );
      }
    }
  }

  async listCampaigns(workspaceId: string): Promise<CampaignSummaryItem[]> {
    const rows = await this.prisma.client.campaign.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      select: campaignSummarySelect,
    });

    if (rows.length === 0) {
      return [];
    }

    const campaignIds = rows.map((r) => r.id);
    const [sentGroups, repliedGroups] = await Promise.all([
      this.prisma.client.emailJob.groupBy({
        by: ['campaignId'],
        where: {
          workspaceId,
          campaignId: { in: campaignIds },
          status: 'SENT',
        },
        _count: { _all: true },
      }),
      this.prisma.client.campaignLead.groupBy({
        by: ['campaignId'],
        where: {
          workspaceId,
          campaignId: { in: campaignIds },
          status: 'REPLIED',
        },
        _count: { _all: true },
      }),
    ]);

    const sentMap = new Map(
      sentGroups.map((g) => [g.campaignId, g._count._all]),
    );
    const repliedMap = new Map(
      repliedGroups.map((g) => [g.campaignId, g._count._all]),
    );

    return rows.map((row) =>
      this.mapSummary(row, {
        sentCount: sentMap.get(row.id) ?? 0,
        repliedCount: repliedMap.get(row.id) ?? 0,
      }),
    );
  }

  async getCampaign(
    workspaceId: string,
    campaignId: string,
  ): Promise<CampaignDetailItem> {
    const row = await this.prisma.client.campaign.findUnique({
      where: { id_workspaceId: { id: campaignId, workspaceId } },
      select: campaignSummarySelect,
    });
    if (!row) {
      throw new NotFoundException('Campaign not found.');
    }
    const counts = await this.getCampaignCounts(workspaceId, campaignId);
    return this.mapDetail(row, counts);
  }

  async createCampaign(
    actor: WorkspaceMembershipContext,
    dto: CreateCampaignDto,
  ): Promise<CampaignDetailItem> {
    await this.validateWorkspaceReferences(
      actor.workspaceId,
      dto.leadListId,
      dto.emailAccountId,
    );

    const created = await this.prisma.client.$transaction(async (tx) => {
      const campaign = await tx.campaign.create({
        data: {
          workspaceId: actor.workspaceId,
          name: dto.name,
          leadListId: dto.leadListId ?? null,
          emailAccountId: dto.emailAccountId ?? null,
          sendingWindowStart: dto.sendingWindowStart ?? 8,
          sendingWindowEnd: dto.sendingWindowEnd ?? 18,
          sendingTimezone: dto.sendingTimezone ?? 'UTC',
          sendingDays: dto.sendingDays ?? [1, 2, 3, 4, 5],
          dailyLimit: dto.dailyLimit ?? 50,
          scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null,
          status: 'DRAFT',
        },
      });

      const sequence = await tx.sequence.create({
        data: {
          workspaceId: actor.workspaceId,
          campaignId: campaign.id,
          name: `${dto.name} Sequence`,
          status: 'DRAFT',
        },
      });

      if (dto.steps && dto.steps.length > 0) {
        const sortedSteps = [...dto.steps].sort((a, b) => a.position - b.position);
        await tx.sequenceStep.createMany({
          data: sortedSteps.map((step, idx) => ({
            workspaceId: actor.workspaceId,
            campaignId: campaign.id,
            sequenceId: sequence.id,
            position: idx + 1,
            delayDays: step.delayDays,
            subject: step.subject,
            bodyText: step.bodyText,
            bodyHtml: step.bodyHtml ?? null,
            enabled: step.enabled,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'campaign.created',
          entityType: 'Campaign',
          entityId: campaign.id,
          metadata: { name: campaign.name },
        },
      });

      return campaign;
    });

    return this.getCampaign(actor.workspaceId, created.id);
  }

  async updateCampaign(
    actor: WorkspaceMembershipContext,
    campaignId: string,
    dto: UpdateCampaignDto,
  ): Promise<CampaignDetailItem> {
    const existing = await this.prisma.client.campaign.findUnique({
      where: { id_workspaceId: { id: campaignId, workspaceId: actor.workspaceId } },
      select: { id: true, name: true, sequence: { select: { id: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Campaign not found.');
    }

    await this.validateWorkspaceReferences(
      actor.workspaceId,
      dto.leadListId,
      dto.emailAccountId,
    );

    await this.prisma.client.$transaction(async (tx) => {
      await tx.campaign.update({
        where: { id_workspaceId: { id: campaignId, workspaceId: actor.workspaceId } },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.leadListId !== undefined ? { leadListId: dto.leadListId } : {}),
          ...(dto.emailAccountId !== undefined
            ? { emailAccountId: dto.emailAccountId }
            : {}),
          ...(dto.sendingWindowStart !== undefined
            ? { sendingWindowStart: dto.sendingWindowStart }
            : {}),
          ...(dto.sendingWindowEnd !== undefined
            ? { sendingWindowEnd: dto.sendingWindowEnd }
            : {}),
          ...(dto.sendingTimezone !== undefined
            ? { sendingTimezone: dto.sendingTimezone }
            : {}),
          ...(dto.sendingDays !== undefined ? { sendingDays: dto.sendingDays } : {}),
          ...(dto.dailyLimit !== undefined ? { dailyLimit: dto.dailyLimit } : {}),
          ...(dto.scheduledAt !== undefined
            ? { scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : null }
            : {}),
        },
      });

      if (dto.steps !== undefined) {
        const sequenceId =
          existing.sequence?.id ??
          (
            await tx.sequence.create({
              data: {
                workspaceId: actor.workspaceId,
                campaignId,
                name: `${dto.name ?? existing.name} Sequence`,
              },
            })
          ).id;

        await tx.sequenceStep.deleteMany({
          where: { workspaceId: actor.workspaceId, campaignId, sequenceId },
        });

        if (dto.steps.length > 0) {
          const sortedSteps = [...dto.steps].sort((a, b) => a.position - b.position);
          await tx.sequenceStep.createMany({
            data: sortedSteps.map((step, idx) => ({
              workspaceId: actor.workspaceId,
              campaignId,
              sequenceId,
              position: idx + 1,
              delayDays: step.delayDays,
              subject: step.subject,
              bodyText: step.bodyText,
              bodyHtml: step.bodyHtml ?? null,
              enabled: step.enabled,
            })),
          });
        }
      }
    });

    return this.getCampaign(actor.workspaceId, campaignId);
  }

  async duplicateCampaign(
    actor: WorkspaceMembershipContext,
    campaignId: string,
  ): Promise<CampaignDetailItem> {
    const source = await this.getCampaign(actor.workspaceId, campaignId);
    return this.createCampaign(actor, {
      name: `Copy of ${source.name}`.slice(0, 140),
      leadListId: source.leadListId,
      emailAccountId: source.emailAccountId,
      sendingWindowStart: source.sendingWindowStart,
      sendingWindowEnd: source.sendingWindowEnd,
      sendingTimezone: source.sendingTimezone,
      sendingDays: source.sendingDays,
      dailyLimit: source.dailyLimit,
      steps: source.steps.map((s) => ({
        position: s.position,
        delayDays: s.delayDays,
        subject: s.subject,
        bodyText: s.bodyText,
        bodyHtml: s.bodyHtml,
        enabled: s.enabled,
      })),
    });
  }

  async deleteCampaign(
    actor: WorkspaceMembershipContext,
    campaignId: string,
  ): Promise<{ message: string }> {
    const existing = await this.prisma.client.campaign.findUnique({
      where: { id_workspaceId: { id: campaignId, workspaceId: actor.workspaceId } },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Campaign not found.');
    }

    await this.prisma.client.$transaction([
      this.prisma.client.campaign.delete({
        where: { id_workspaceId: { id: campaignId, workspaceId: actor.workspaceId } },
      }),
      this.prisma.client.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'campaign.deleted',
          entityType: 'Campaign',
          entityId: campaignId,
        },
      }),
    ]);

    return { message: 'Campaign deleted.' };
  }

  async archiveCampaign(
    actor: WorkspaceMembershipContext,
    campaignId: string,
  ): Promise<CampaignDetailItem> {
    const existing = await this.prisma.client.campaign.findUnique({
      where: { id_workspaceId: { id: campaignId, workspaceId: actor.workspaceId } },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Campaign not found.');
    }

    await this.prisma.client.$transaction([
      this.prisma.client.campaign.update({
        where: { id_workspaceId: { id: campaignId, workspaceId: actor.workspaceId } },
        data: { status: 'ARCHIVED' },
      }),
      this.prisma.client.emailJob.updateMany({
        where: {
          workspaceId: actor.workspaceId,
          campaignId,
          status: { in: ['PENDING', 'SCHEDULED'] },
        },
        data: { status: 'CANCELLED' },
      }),
    ]);

    return this.getCampaign(actor.workspaceId, campaignId);
  }

  async pauseCampaign(
    actor: WorkspaceMembershipContext,
    campaignId: string,
  ): Promise<CampaignDetailItem> {
    const campaign = await this.prisma.client.campaign.findUnique({
      where: { id_workspaceId: { id: campaignId, workspaceId: actor.workspaceId } },
      select: { id: true, status: true },
    });
    if (!campaign) {
      throw new NotFoundException('Campaign not found.');
    }
    if (this.entitlement) {
      await this.entitlement.assertWithinLimit(
        actor.workspaceId,
        'activeCampaigns',
        1,
      );
    }

    await this.prisma.client.$transaction([
      this.prisma.client.campaign.update({
        where: { id_workspaceId: { id: campaignId, workspaceId: actor.workspaceId } },
        data: { status: 'PAUSED' },
      }),
      this.prisma.client.emailJob.updateMany({
        where: {
          workspaceId: actor.workspaceId,
          campaignId,
          status: { in: ['PENDING', 'SCHEDULED'] },
        },
        data: { status: 'CANCELLED' },
      }),
      this.prisma.client.auditLog.create({
        data: {
          workspaceId: actor.workspaceId,
          actorUserId: actor.userId,
          workspaceMemberId: actor.id,
          action: 'campaign.paused',
          entityType: 'Campaign',
          entityId: campaignId,
        },
      }),
    ]);

    return this.getCampaign(actor.workspaceId, campaignId);
  }

  async resumeCampaign(
    actor: WorkspaceMembershipContext,
    campaignId: string,
  ): Promise<CampaignDetailItem> {
    const campaign = await this.prisma.client.campaign.findUnique({
      where: { id_workspaceId: { id: campaignId, workspaceId: actor.workspaceId } },
      select: {
        id: true,
        status: true,
        emailAccountId: true,
        sequence: {
          select: {
            steps: {
              where: { enabled: true },
              orderBy: { position: 'asc' },
            },
          },
        },
      },
    });
    if (!campaign) {
      throw new NotFoundException('Campaign not found.');
    }
    if (this.entitlement) {
      await this.entitlement.assertWithinLimit(
        actor.workspaceId,
        'activeCampaigns',
        1,
      );
    }
    if (campaign.status !== 'PAUSED') {
      throw new BadRequestException('Only paused campaigns can be resumed.');
    }
    if (!campaign.emailAccountId) {
      throw new BadRequestException('Campaign has no sending account.');
    }

    const enabledSteps = campaign.sequence?.steps ?? [];
    if (enabledSteps.length === 0) {
      throw new BadRequestException('Campaign has no enabled sequence steps.');
    }

    const activeLeads = await this.prisma.client.campaignLead.findMany({
      where: {
        workspaceId: actor.workspaceId,
        campaignId,
        status: { in: ['PENDING', 'ACTIVE'] },
      },
      include: {
        lead: true,
      },
    });

    await this.prisma.client.campaign.update({
      where: { id_workspaceId: { id: campaignId, workspaceId: actor.workspaceId } },
      data: { status: 'ACTIVE' },
    });

    const resumeToken = Date.now().toString(36);
    for (const cl of activeLeads) {
      if (
        cl.lead.status === 'UNSUBSCRIBED' ||
        cl.lead.status === 'BOUNCED' ||
        cl.lead.verificationStatus === 'INVALID'
      ) {
        continue;
      }
      const nextStep =
        enabledSteps.find((s) => s.position >= Math.max(1, cl.currentStepPosition)) ??
        enabledSteps[0];
      if (!nextStep) continue;

      const idempotencyKey = `campaign:${campaignId}:lead:${cl.leadId}:step:${nextStep.id}`;
      const existingJob = await this.prisma.client.emailJob.findUnique({
        where: {
          workspaceId_idempotencyKey: {
            workspaceId: actor.workspaceId,
            idempotencyKey,
          },
        },
      });

      if (existingJob?.status === 'SENT') {
        continue;
      }

      const rendered = this.renderStepForLead(nextStep, {
        firstName: cl.lead.firstName,
        lastName: cl.lead.lastName,
        companyName: cl.lead.companyName,
        jobTitle: cl.lead.jobTitle,
        email: cl.lead.email,
        website: cl.lead.website,
        country: cl.lead.country,
        customFields:
          (cl.lead.customFields as Record<
            string,
            string | number | boolean | null
          > | null) ?? null,
      });
      const jobRecord = existingJob
        ? await this.prisma.client.emailJob.update({
            where: {
              id_workspaceId: { id: existingJob.id, workspaceId: actor.workspaceId },
            },
            data: { status: 'PENDING', lastErrorCode: null, lastErrorMessage: null },
          })
        : await this.prisma.client.emailJob.create({
            data: {
              workspaceId: actor.workspaceId,
              campaignId,
              campaignLeadId: cl.id,
              emailAccountId: campaign.emailAccountId,
              sequenceStepId: nextStep.id,
              toEmail: cl.lead.email,
              subject: rendered.subject,
              textBody: rendered.bodyText,
              htmlBody: rendered.bodyHtml,
              idempotencyKey,
              status: 'PENDING',
            },
          });

      await this.emailSendingQueue.add(
        'send-email',
        {
          emailJobId: jobRecord.id,
          workspaceId: actor.workspaceId,
          emailAccountId: campaign.emailAccountId,
          idempotencyKey,
          toEmail: cl.lead.email,
          subject: rendered.subject,
          textBody: rendered.bodyText,
          ...(rendered.bodyHtml ? { htmlBody: rendered.bodyHtml } : {}),
          leadId: cl.leadId,
        },
        {
          jobId: `${actor.workspaceId}:${idempotencyKey}:resume:${resumeToken}`,
          attempts: 5,
          backoff: { type: 'exponential', delay: 5000 },
          removeOnComplete: 500,
        },
      );
    }

    return this.getCampaign(actor.workspaceId, campaignId);
  }

  private renderStepForLead(
    step: { subject: string; bodyText: string; bodyHtml: string | null },
    lead: PersonalizationContext,
  ): { subject: string; bodyText: string; bodyHtml: string | null } {
    const subjectRes = renderPersonalizationTemplate(step.subject, lead);
    const textRes = renderPersonalizationTemplate(step.bodyText, lead);
    const htmlRes = step.bodyHtml
      ? renderPersonalizationTemplate(step.bodyHtml, lead, { htmlEscape: true })
      : null;

    return {
      subject: subjectRes.rendered,
      bodyText: textRes.rendered,
      bodyHtml: htmlRes ? htmlRes.rendered : null,
    };
  }

  async launchCampaign(
    actor: WorkspaceMembershipContext,
    campaignId: string,
  ): Promise<CampaignLaunchResult> {
    const campaign = await this.prisma.client.campaign.findUnique({
      where: { id_workspaceId: { id: campaignId, workspaceId: actor.workspaceId } },
      select: {
        id: true,
        status: true,
        leadListId: true,
        emailAccountId: true,
        scheduledAt: true,
        sequence: {
          select: {
            id: true,
            steps: {
              where: { enabled: true },
              orderBy: { position: 'asc' },
            },
          },
        },
      },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found.');
    }
    if (this.entitlement) {
      await this.entitlement.assertWithinLimit(
        actor.workspaceId,
        'activeCampaigns',
        1,
      );
    }
    if (!campaign.leadListId) {
      throw new BadRequestException('Select a lead list before launching.');
    }
    if (!campaign.emailAccountId) {
      throw new BadRequestException('Select a sending email account before launching.');
    }

    const account = await this.prisma.client.emailAccount.findUnique({
      where: {
        id_workspaceId: {
          id: campaign.emailAccountId,
          workspaceId: actor.workspaceId,
        },
      },
      select: { id: true, status: true },
    });
    if (!account || account.status !== 'ACTIVE') {
      throw new BadRequestException('Selected email account is not active.');
    }

    const enabledSteps = campaign.sequence?.steps ?? [];
    const firstStep = enabledSteps[0];
    if (!firstStep) {
      throw new BadRequestException(
        'Create at least one enabled sequence step before launching.',
      );
    }

    const listMembers = await this.prisma.client.leadListMember.findMany({
      where: { workspaceId: actor.workspaceId, leadListId: campaign.leadListId },
      include: { lead: true },
    });

    if (listMembers.length === 0) {
      throw new BadRequestException('Selected lead list has no leads.');
    }

    const suppressions = await this.prisma.client.suppression.findMany({
      where: { workspaceId: actor.workspaceId },
      select: { email: true },
    });
    const suppressedEmails = new Set(suppressions.map((s) => s.email));

    const now = new Date();
    const baseStart =
      campaign.scheduledAt && campaign.scheduledAt.getTime() > now.getTime()
        ? campaign.scheduledAt
        : now;
    const stepDelayMs = firstStep.delayDays * 24 * 60 * 60 * 1000;
    const targetSendAt = new Date(baseStart.getTime() + stepDelayMs);
    const isFuture = targetSendAt.getTime() > Date.now() + 1000;

    await this.prisma.client.campaign.update({
      where: { id_workspaceId: { id: campaignId, workspaceId: actor.workspaceId } },
      data: {
        status: isFuture ? 'SCHEDULED' : 'ACTIVE',
        startedAt: now,
      },
    });

    let enrolledLeads = 0;
    let queuedJobs = 0;
    let skippedSuppressedOrInvalid = 0;
    const seenLeadIds = new Set<string>();

    for (const member of listMembers) {
      const lead = member.lead;
      if (seenLeadIds.has(lead.id)) continue;
      seenLeadIds.add(lead.id);

      if (
        suppressedEmails.has(lead.email) ||
        lead.status === 'UNSUBSCRIBED' ||
        lead.status === 'BOUNCED' ||
        lead.verificationStatus === 'INVALID'
      ) {
        skippedSuppressedOrInvalid += 1;
        continue;
      }

      const campaignLead = await this.prisma.client.campaignLead.upsert({
        where: {
          workspaceId_campaignId_leadId: {
            workspaceId: actor.workspaceId,
            campaignId,
            leadId: lead.id,
          },
        },
        update: {},
        create: {
          workspaceId: actor.workspaceId,
          campaignId,
          leadId: lead.id,
          status: 'ACTIVE',
          currentStepPosition: firstStep.position,
        },
      });
      enrolledLeads += 1;

      const idempotencyKey = `campaign:${campaignId}:lead:${lead.id}:step:${firstStep.id}`;
      const existingJob = await this.prisma.client.emailJob.findUnique({
        where: {
          workspaceId_idempotencyKey: {
            workspaceId: actor.workspaceId,
            idempotencyKey,
          },
        },
        select: { id: true },
      });
      if (existingJob) continue;

      const rendered = this.renderStepForLead(firstStep, {
        firstName: lead.firstName,
        lastName: lead.lastName,
        companyName: lead.companyName,
        jobTitle: lead.jobTitle,
        email: lead.email,
        website: lead.website,
        country: lead.country,
        customFields:
          (lead.customFields as Record<string, string | number | boolean | null> | null) ??
          null,
      });

      const jobRecord = await this.prisma.client.$transaction(async (tx) => {
        const createdJob = await tx.emailJob.create({
          data: {
            workspaceId: actor.workspaceId,
            campaignId,
            campaignLeadId: campaignLead.id,
            emailAccountId: account.id,
            sequenceStepId: firstStep.id,
            toEmail: lead.email,
            subject: rendered.subject,
            textBody: rendered.bodyText,
            htmlBody: rendered.bodyHtml,
            idempotencyKey,
            status: isFuture ? 'SCHEDULED' : 'PENDING',
            scheduledAt: isFuture ? targetSendAt : null,
          },
        });

        await tx.emailEvent.create({
          data: {
            workspaceId: actor.workspaceId,
            emailJobId: createdJob.id,
            type: 'QUEUED',
            occurredAt: new Date(),
            metadata: { campaignId, sequenceStepId: firstStep.id },
          },
        });

        return createdJob;
      });

      const bullJobId = `${actor.workspaceId}:${idempotencyKey}`;
      if (isFuture) {
        await this.scheduledEmailsQueue.add(
          'dispatch-scheduled-email',
          {
            emailJobId: jobRecord.id,
            workspaceId: actor.workspaceId,
            scheduledAt: targetSendAt.toISOString(),
          },
          {
            jobId: bullJobId,
            delay: Math.max(0, targetSendAt.getTime() - Date.now()),
            removeOnComplete: 500,
          },
        );
      } else {
        await this.emailSendingQueue.add(
          'send-email',
          {
            emailJobId: jobRecord.id,
            workspaceId: actor.workspaceId,
            emailAccountId: account.id,
            idempotencyKey,
            toEmail: lead.email,
            subject: rendered.subject,
            textBody: rendered.bodyText,
            ...(rendered.bodyHtml ? { htmlBody: rendered.bodyHtml } : {}),
            leadId: lead.id,
          },
          {
            jobId: bullJobId,
            attempts: 5,
            backoff: { type: 'exponential', delay: 5000 },
            removeOnComplete: 500,
          },
        );
      }
      queuedJobs += 1;
    }

    const updatedDetail = await this.getCampaign(actor.workspaceId, campaignId);
    return {
      campaign: updatedDetail,
      enrolledLeads,
      queuedJobs,
      skippedSuppressedOrInvalid,
    };
  }

  async previewEmail(
    workspaceId: string,
    dto: PreviewEmailDto,
  ): Promise<PreviewEmailResponse> {
    let context: PersonalizationContext = {
      firstName: dto.sampleData?.firstName ?? 'Alex',
      lastName: dto.sampleData?.lastName ?? 'Rivera',
      company: dto.sampleData?.company ?? 'Acme Cloud',
      jobTitle: dto.sampleData?.jobTitle ?? 'VP of Growth',
      email: dto.sampleData?.email ?? 'alex@acme.example',
    };

    if (dto.leadId) {
      const lead = await this.prisma.client.lead.findUnique({
        where: { id_workspaceId: { id: dto.leadId, workspaceId } },
      });
      if (lead) {
        context = {
          firstName: lead.firstName,
          lastName: lead.lastName,
          companyName: lead.companyName,
          jobTitle: lead.jobTitle,
          email: lead.email,
          website: lead.website,
          country: lead.country,
          customFields:
            (lead.customFields as Record<string, string | number | boolean | null> | null) ??
            null,
        };
      }
    }

    const subjectRes = renderPersonalizationTemplate(dto.subject, context);
    const textRes = renderPersonalizationTemplate(dto.bodyText, context);
    const htmlRes = dto.bodyHtml
      ? renderPersonalizationTemplate(dto.bodyHtml, context, { htmlEscape: true })
      : null;

    const missingVariables = Array.from(
      new Set([
        ...subjectRes.missingVariables,
        ...textRes.missingVariables,
        ...(htmlRes?.missingVariables ?? []),
      ]),
    );

    return {
      subject: subjectRes.rendered,
      bodyText: textRes.rendered,
      bodyHtml: htmlRes ? htmlRes.rendered : null,
      missingVariables,
    };
  }

  async sendTestEmail(
    actor: WorkspaceMembershipContext,
    dto: SendTestEmailDto,
  ): Promise<EmailJobItem> {
    const context: PersonalizationContext = {
      firstName: dto.sampleData?.firstName ?? 'Alex',
      lastName: dto.sampleData?.lastName ?? 'Rivera',
      company: dto.sampleData?.company ?? 'Acme Cloud',
      jobTitle: dto.sampleData?.jobTitle ?? 'VP of Growth',
      email: dto.toEmail,
    };

    const subjectRes = renderPersonalizationTemplate(dto.subject, context);
    const textRes = renderPersonalizationTemplate(dto.bodyText, context);
    const htmlRes = dto.bodyHtml
      ? renderPersonalizationTemplate(dto.bodyHtml, context, { htmlEscape: true })
      : null;

    return this.sendingService.queueEmail(actor, {
      emailAccountId: dto.emailAccountId,
      toEmail: dto.toEmail,
      subject: `[TEST] ${subjectRes.rendered}`,
      textBody: textRes.rendered,
      ...(htmlRes?.rendered ? { htmlBody: htmlRes.rendered } : {}),
      idempotencyKey: `test:${actor.userId}:${Date.now()}`,
    });
  }
}
