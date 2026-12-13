import { z } from 'zod';

export const listConversationsQuerySchema = z.object({
  status: z.enum(['OPEN', 'CLOSED', 'ARCHIVED']).optional(),
  isRead: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  emailAccountId: z.string().trim().min(1).optional(),
  search: z.string().trim().max(200).optional(),
});

export const updateConversationSchema = z
  .object({
    status: z.enum(['OPEN', 'CLOSED', 'ARCHIVED']).optional(),
    isRead: z.boolean().optional(),
  })
  .refine((d) => d.status !== undefined || d.isRead !== undefined, {
    message: 'Provide status or isRead to update.',
  });

export const webhookEventSchema = z.object({
  providerEventId: z.string().trim().min(1).max(255),
  type: z.enum(['DELIVERED', 'BOUNCED', 'COMPLAINED', 'REPLIED', 'FAILED']),
  occurredAt: z.string().datetime(),
  emailJobId: z.string().trim().min(1).optional(),
  emailMessageId: z.string().trim().min(1).optional(),
  fromEmail: z.string().trim().email().optional(),
  subject: z.string().max(998).optional(),
  textBody: z.string().max(100_000).optional(),
  metadata: z
    .record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean(), z.null()]),
    )
    .optional(),
});

export type ListConversationsQueryDto = z.infer<
  typeof listConversationsQuerySchema
>;
export type UpdateConversationDto = z.infer<typeof updateConversationSchema>;
export type WebhookEventDto = z.infer<typeof webhookEventSchema>;
