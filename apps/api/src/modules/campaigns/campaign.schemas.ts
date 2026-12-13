import { z } from 'zod';

function isValidIanaTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const sequenceStepSchema = z.object({
  id: z.string().trim().min(1).optional(),
  position: z.number().int().min(1).max(50),
  delayDays: z.number().int().min(0).max(365).default(0),
  subject: z.string().trim().min(1, 'Step subject is required.').max(998),
  bodyText: z.string().min(1, 'Step plain-text content is required.').max(100_000),
  bodyHtml: z.string().max(200_000).nullable().optional(),
  enabled: z.boolean().default(true),
});

export const createCampaignSchema = z.object({
  name: z.string().trim().min(2, 'Campaign name must be at least 2 characters.').max(140),
  leadListId: z.string().trim().min(1).nullable().optional(),
  emailAccountId: z.string().trim().min(1).nullable().optional(),
  sendingWindowStart: z.number().int().min(0).max(23).default(8),
  sendingWindowEnd: z.number().int().min(0).max(23).default(18),
  sendingTimezone: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .refine(isValidIanaTimezone, 'Invalid IANA timezone.')
    .default('UTC'),
  sendingDays: z
    .array(z.number().int().min(1).max(7))
    .min(1, 'Select at least one sending day.')
    .max(7)
    .default([1, 2, 3, 4, 5]),
  dailyLimit: z.number().int().min(1).max(2000).default(50),
  scheduledAt: z.string().datetime().nullable().optional(),
  steps: z.array(sequenceStepSchema).max(20).optional(),
});

export const updateCampaignSchema = createCampaignSchema.partial();

export const previewEmailSchema = z.object({
  subject: z.string().max(998),
  bodyText: z.string().max(100_000),
  bodyHtml: z.string().max(200_000).nullable().optional(),
  leadId: z.string().trim().min(1).optional(),
  sampleData: z
    .object({
      firstName: z.string().max(120).optional(),
      lastName: z.string().max(120).optional(),
      company: z.string().max(180).optional(),
      jobTitle: z.string().max(180).optional(),
      email: z.string().max(255).optional(),
    })
    .optional(),
});

export const sendTestEmailSchema = z.object({
  emailAccountId: z.string().trim().min(1, 'Sending account is required.'),
  toEmail: z.string().trim().email('Valid recipient email is required.'),
  subject: z.string().trim().min(1, 'Subject is required.').max(998),
  bodyText: z.string().min(1, 'Plain-text body is required.').max(100_000),
  bodyHtml: z.string().max(200_000).nullable().optional(),
  sampleData: z
    .object({
      firstName: z.string().max(120).optional(),
      lastName: z.string().max(120).optional(),
      company: z.string().max(180).optional(),
      jobTitle: z.string().max(180).optional(),
    })
    .optional(),
});

export type CreateCampaignDto = z.infer<typeof createCampaignSchema>;
export type UpdateCampaignDto = z.infer<typeof updateCampaignSchema>;
export type PreviewEmailDto = z.infer<typeof previewEmailSchema>;
export type SendTestEmailDto = z.infer<typeof sendTestEmailSchema>;
