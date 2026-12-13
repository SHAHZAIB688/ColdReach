'use client';

import {
  Archive,
  Copy,
  Pause,
  Pencil,
  Play,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { CampaignStatus } from '@coldreach/shared';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import {
  Badge,
  Button,
  EmptyState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { useSession } from '@/features/auth/use-auth';
import { campaignApi } from '@/features/campaigns/campaign-api';
import { CampaignWizard } from '@/features/campaigns/campaign-wizard';
import {
  useArchiveCampaign,
  useCampaigns,
  useDeleteCampaign,
  useDuplicateCampaign,
  usePauseCampaign,
  useResumeCampaign,
} from '@/features/campaigns/use-campaigns';
import { ApiError } from '@/lib/api-client';
import type { CampaignDetailItem } from '@coldreach/shared';

const statusVariant: Record<
  CampaignStatus,
  'default' | 'info' | 'success' | 'warning' | 'danger'
> = {
  DRAFT: 'default',
  SCHEDULED: 'info',
  ACTIVE: 'success',
  PAUSED: 'warning',
  COMPLETED: 'info',
  ARCHIVED: 'default',
};

export default function CampaignsPage() {
  const { data: session } = useSession();
  const activeWorkspace = session?.workspaces.find(
    (w) => w.id === session.activeWorkspaceId,
  );
  const workspaceId = activeWorkspace?.id ?? null;
  const canEdit =
    activeWorkspace?.role === 'OWNER' ||
    activeWorkspace?.role === 'ADMIN' ||
    activeWorkspace?.role === 'MEMBER';

  const { data: campaigns = [], isLoading, isError, error } =
    useCampaigns(workspaceId);
  const duplicateCampaign = useDuplicateCampaign(workspaceId);
  const pauseCampaign = usePauseCampaign(workspaceId);
  const resumeCampaign = useResumeCampaign(workspaceId);
  const archiveCampaign = useArchiveCampaign(workspaceId);
  const deleteCampaign = useDeleteCampaign(workspaceId);

  const [tab, setTab] = useState('ALL');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] =
    useState<CampaignDetailItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = campaigns.filter(
    (c) => tab === 'ALL' || c.status === tab,
  );

  const handleEdit = async (campaignId: string) => {
    if (!workspaceId) return;
    setActionError(null);
    try {
      const detail = await campaignApi.getCampaign(workspaceId, campaignId);
      setEditingCampaign(detail);
      setWizardOpen(true);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Unable to load campaign.',
      );
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          title="Campaigns"
          description="Build multi-step email sequences, personalize messages, and control sending schedules."
          actions={
            canEdit && (
              <Button
                onClick={() => {
                  setEditingCampaign(null);
                  setWizardOpen(true);
                }}
                disabled={!workspaceId}
              >
                <Plus className="h-4 w-4" />
                New campaign
              </Button>
            )
          }
        />

        <Tabs value={tab} onValueChange={setTab} defaultValue="ALL">
          <TabsList>
            <TabsTrigger value="ALL">All</TabsTrigger>
            <TabsTrigger value="ACTIVE">Active</TabsTrigger>
            <TabsTrigger value="SCHEDULED">Scheduled</TabsTrigger>
            <TabsTrigger value="PAUSED">Paused</TabsTrigger>
            <TabsTrigger value="DRAFT">Draft</TabsTrigger>
            <TabsTrigger value="ARCHIVED">Archived</TabsTrigger>
          </TabsList>
        </Tabs>

        {actionError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
            {actionError}
          </div>
        )}

        {isLoading ? (
          <TableSkeleton rows={5} />
        ) : isError ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-600 dark:text-red-400">
            {error instanceof ApiError
              ? error.message
              : 'Unable to load campaigns.'}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Send className="h-5 w-5" />}
            title="No campaigns found"
            description="Create a campaign with our 7-step wizard to launch personalized outreach sequences."
            action={
              canEdit ? (
                <Button
                  onClick={() => {
                    setEditingCampaign(null);
                    setWizardOpen(true);
                  }}
                >
                  Create campaign
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Campaign</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Audience / Inbox</TableHead>
                <TableHead>Steps</TableHead>
                <TableHead>Leads</TableHead>
                <TableHead>Sent / Replied</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((campaign) => (
                <TableRow key={campaign.id}>
                  <TableCell>
                    <p className="font-medium text-foreground">{campaign.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {campaign.sendingWindowStart}:00–{campaign.sendingWindowEnd}:00{' '}
                      {campaign.sendingTimezone}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant[campaign.status]}>
                      {campaign.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs font-medium">
                      {campaign.leadListName ?? 'No list'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {campaign.emailAccountAddress ?? 'No inbox'}
                    </p>
                  </TableCell>
                  <TableCell>{campaign.stepCount}</TableCell>
                  <TableCell>{campaign.leadCount}</TableCell>
                  <TableCell>
                    {campaign.sentCount} / {campaign.repliedCount}
                  </TableCell>
                  <TableCell className="text-right">
                    {canEdit && (
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Edit ${campaign.name}`}
                          onClick={() => void handleEdit(campaign.id)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Duplicate ${campaign.name}`}
                          onClick={() =>
                            void duplicateCampaign.mutateAsync(campaign.id)
                          }
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        {campaign.status === 'ACTIVE' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Pause ${campaign.name}`}
                            onClick={() =>
                              void pauseCampaign.mutateAsync(campaign.id)
                            }
                          >
                            <Pause className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {campaign.status === 'PAUSED' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Resume ${campaign.name}`}
                            onClick={() =>
                              void resumeCampaign.mutateAsync(campaign.id)
                            }
                          >
                            <Play className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {campaign.status !== 'ARCHIVED' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Archive ${campaign.name}`}
                            onClick={() =>
                              void archiveCampaign.mutateAsync(campaign.id)
                            }
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete ${campaign.name}`}
                          onClick={() =>
                            void deleteCampaign.mutateAsync(campaign.id)
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <CampaignWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        workspaceId={workspaceId}
        initialCampaign={editingCampaign}
      />
    </AppShell>
  );
}
