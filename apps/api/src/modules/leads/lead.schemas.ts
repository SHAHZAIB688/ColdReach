import { z } from 'zod';

export const leadStatusSchema = z.enum([
  'NEW',
  'CONTACTED',
  'REPLIED',
  'BOUNCED',
  'UNSUBSCRIBED',
]);

export const leadVerificationStatusSchema = z.enum([
  'UNVERIFIED',
  'PENDING',
  'VALID',
  'INVALID',
  'RISKY',
  'UNKNOWN',
]);

const optionalShortString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v.length === 0 ? null : v))
    .nullable()
    .optional();

const customFieldValueSchema = z.union([
  z.string().max(1000),
  z.number(),
  z.boolean(),
  z.null(),
]);

export const createLeadSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.').max(255),
  firstName: optionalShortString(120),
  lastName: optionalShortString(120),
  companyName: optionalShortString(180),
  jobTitle: optionalShortString(180),
  website: optionalShortString(255),
  country: optionalShortString(100),
  linkedinUrl: optionalShortString(500),
  status: leadStatusSchema.optional(),
  verificationStatus: leadVerificationStatusSchema.optional(),
  tags: z
    .array(z.string().trim().min(1).max(60))
    .max(50)
    .optional(),
  customFields: z.record(z.string().trim().min(1).max(100), customFieldValueSchema).nullable().optional(),
  listIds: z.array(z.string().trim().min(1)).max(50).optional(),
});

export const updateLeadSchema = createLeadSchema.partial();

export const listLeadsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(200).optional(),
  status: leadStatusSchema.optional(),
  verificationStatus: leadVerificationStatusSchema.optional(),
  country: z.string().trim().max(100).optional(),
  tag: z.string().trim().max(60).optional(),
  listId: z.string().trim().min(1).optional(),
  sortBy: z
    .enum([
      'createdAt',
      'updatedAt',
      'email',
      'firstName',
      'lastName',
      'companyName',
      'status',
    ])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const csvPreviewSchema = z.object({
  csvContent: z
    .string()
    .min(1, 'CSV content cannot be empty.')
    .max(10_000_000, 'CSV file exceeds 10 MB limit.'),
});

export const columnMappingTargetSchema = z.enum([
  'email',
  'firstName',
  'lastName',
  'companyName',
  'jobTitle',
  'website',
  'country',
  'linkedinUrl',
  'tags',
  'status',
  'verificationStatus',
  'custom',
  'ignore',
]);

export const csvImportSchema = z.object({
  csvContent: z
    .string()
    .min(1, 'CSV content cannot be empty.')
    .max(10_000_000, 'CSV file exceeds 10 MB limit.'),
  mapping: z.record(z.string().min(1), columnMappingTargetSchema),
  listId: z.string().trim().min(1).optional(),
});

export const createLeadListSchema = z.object({
  name: z.string().trim().min(1, 'List name is required.').max(120),
  description: optionalShortString(500),
});

export const updateLeadListSchema = createLeadListSchema.partial();

export const manageListMembersSchema = z.object({
  leadIds: z
    .array(z.string().trim().min(1))
    .min(1, 'At least one lead ID is required.')
    .max(500),
});

export type CreateLeadDto = z.infer<typeof createLeadSchema>;
export type UpdateLeadDto = z.infer<typeof updateLeadSchema>;
export type ListLeadsQueryDto = z.infer<typeof listLeadsQuerySchema>;
export type CsvPreviewDto = z.infer<typeof csvPreviewSchema>;
export type CsvImportDto = z.infer<typeof csvImportSchema>;
export type CreateLeadListDto = z.infer<typeof createLeadListSchema>;
export type UpdateLeadListDto = z.infer<typeof updateLeadListSchema>;
export type ManageListMembersDto = z.infer<typeof manageListMembersSchema>;
