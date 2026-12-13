import { z } from 'zod';

export const bulkVerifyLeadsSchema = z.object({
  leadIds: z
    .array(z.string().trim().min(1))
    .min(1, 'Select at least one lead to verify.')
    .max(500, 'At most 500 leads can be queued per batch.'),
  reverify: z.boolean().default(false),
});

export type BulkVerifyLeadsDto = z.infer<typeof bulkVerifyLeadsSchema>;
