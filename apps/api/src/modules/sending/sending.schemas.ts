import { z } from 'zod';

function isValidIanaTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const queueEmailJobSchema = z.object({
  emailAccountId: z.string().trim().min(1, 'Email account ID is required.'),
  toEmail: z.string().trim().email('Valid recipient email is required.').max(255),
  subject: z.string().trim().min(1, 'Subject is required.').max(998),
  textBody: z.string().min(1, 'Email body is required.').max(100_000),
  htmlBody: z.string().max(200_000).optional(),
  idempotencyKey: z.string().trim().min(1).max(200),
  scheduledAt: z.string().datetime().optional(),
  leadId: z.string().trim().min(1).optional(),
});

export const updateSendingControlsSchema = z.object({
  dailySendLimit: z.number().int().min(1).max(2000).optional(),
  hourlySendLimit: z.number().int().min(1).max(500).optional(),
  sendingWindowStart: z.number().int().min(0).max(23).optional(),
  sendingWindowEnd: z.number().int().min(0).max(23).optional(),
  sendingTimezone: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .refine(isValidIanaTimezone, 'Invalid IANA timezone.')
    .optional(),
  isPaused: z.boolean().optional(),
});

export type QueueEmailJobDto = z.infer<typeof queueEmailJobSchema>;
export type UpdateSendingControlsDto = z.infer<typeof updateSendingControlsSchema>;
