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
  listCampaigns: () =>
    apiFetch<CampaignSummaryItem[]>('campaigns'),

  getCampaign: (campaignId: string) =>
    apiFetch<CampaignDetailItem>(`campaigns/${campaignId}`),

  createCampaign: (input: CreateCampaignRequest) =>
    apiFetch<CampaignDetailItem>('campaigns', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  updateCampaign: (campaignId: string, input: UpdateCampaignRequest) =>
    apiFetch<CampaignDetailItem>(`campaigns/${campaignId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  duplicateCampaign: (campaignId: string) =>
    apiFetch<CampaignDetailItem>(`campaigns/${campaignId}/duplicate`, {
      method: 'POST',
    }),

  deleteCampaign: (campaignId: string) =>
    apiFetch<{ message: string }>(`campaigns/${campaignId}`, {
      method: 'DELETE',
    }),

  archiveCampaign: (campaignId: string) =>
    apiFetch<CampaignDetailItem>(`campaigns/${campaignId}/archive`, {
      method: 'POST',
    }),

  pauseCampaign: (campaignId: string) =>
    apiFetch<CampaignDetailItem>(`campaigns/${campaignId}/pause`, {
      method: 'POST',
    }),

  resumeCampaign: (campaignId: string) =>
    apiFetch<CampaignDetailItem>(`campaigns/${campaignId}/resume`, {
      method: 'POST',
    }),

  launchCampaign: (campaignId: string) =>
    apiFetch<CampaignLaunchResult>(`campaigns/${campaignId}/launch`, {
      method: 'POST',
    }),

  previewEmail: (input: PreviewEmailRequest) =>
    apiFetch<PreviewEmailResponse>('campaigns/editor/preview', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  sendTestEmail: (input: SendTestEmailRequest) =>
    apiFetch<EmailJobItem>('campaigns/editor/test-send', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
