import type {
  CampaignDetailItem,
  CampaignLaunchResult,
  CampaignSummaryItem,
  CreateCampaignRequest,
  EmailJobItem,
  PreviewEmailRequest,
  PreviewEmailResponse,
  SendTestEmailRequest,
  UpdateCampaignRequest,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export const campaignApi = {
  listCampaigns: (workspaceId: string) =>
    apiFetch<CampaignSummaryItem[]>(`workspaces/${workspaceId}/campaigns`),

  getCampaign: (workspaceId: string, campaignId: string) =>
    apiFetch<CampaignDetailItem>(`workspaces/${workspaceId}/campaigns/${campaignId}`),

  createCampaign: (workspaceId: string, input: CreateCampaignRequest) =>
    apiFetch<CampaignDetailItem>(`workspaces/${workspaceId}/campaigns`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateCampaign: (
    workspaceId: string,
    campaignId: string,
    input: UpdateCampaignRequest,
  ) =>
    apiFetch<CampaignDetailItem>(`workspaces/${workspaceId}/campaigns/${campaignId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  duplicateCampaign: (workspaceId: string, campaignId: string) =>
    apiFetch<CampaignDetailItem>(
      `workspaces/${workspaceId}/campaigns/${campaignId}/duplicate`,
      { method: 'POST' },
    ),

  deleteCampaign: (workspaceId: string, campaignId: string) =>
    apiFetch<{ message: string }>(`workspaces/${workspaceId}/campaigns/${campaignId}`, {
      method: 'DELETE',
    }),

  archiveCampaign: (workspaceId: string, campaignId: string) =>
    apiFetch<CampaignDetailItem>(
      `workspaces/${workspaceId}/campaigns/${campaignId}/archive`,
      { method: 'POST' },
    ),

  pauseCampaign: (workspaceId: string, campaignId: string) =>
    apiFetch<CampaignDetailItem>(
      `workspaces/${workspaceId}/campaigns/${campaignId}/pause`,
      { method: 'POST' },
    ),

  resumeCampaign: (workspaceId: string, campaignId: string) =>
    apiFetch<CampaignDetailItem>(
      `workspaces/${workspaceId}/campaigns/${campaignId}/resume`,
      { method: 'POST' },
    ),

  launchCampaign: (workspaceId: string, campaignId: string) =>
    apiFetch<CampaignLaunchResult>(
      `workspaces/${workspaceId}/campaigns/${campaignId}/launch`,
      { method: 'POST' },
    ),

  previewEmail: (workspaceId: string, input: PreviewEmailRequest) =>
    apiFetch<PreviewEmailResponse>(
      `workspaces/${workspaceId}/campaigns/editor/preview`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    ),

  sendTestEmail: (workspaceId: string, input: SendTestEmailRequest) =>
    apiFetch<EmailJobItem>(`workspaces/${workspaceId}/campaigns/editor/test-send`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
