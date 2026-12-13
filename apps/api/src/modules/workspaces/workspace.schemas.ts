import { z } from 'zod';

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug must be at least 2 characters.')
  .max(64, 'Slug must be at most 64 characters.')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must use lowercase letters, numbers, and hyphens.');

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters.').max(80),
  slug: slugSchema.optional(),
});

export const updateWorkspaceSchema = z
  .object({
    name: z.string().trim().min(2, 'Workspace name must be at least 2 characters.').max(80).optional(),
    slug: slugSchema.optional(),
  })
  .refine((data) => data.name !== undefined || data.slug !== undefined, {
    message: 'At least one field (name or slug) must be provided.',
  });

export const switchWorkspaceSchema = z.object({
  workspaceId: z.string().trim().min(1, 'Workspace ID is required.'),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.').max(255),
  role: z.enum(['ADMIN', 'MEMBER', 'VIEWER']).default('MEMBER'),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']),
});

export const invitationTokenSchema = z.object({
  token: z.string().trim().min(10, 'Invalid invitation token.').max(256),
});

export type CreateWorkspaceDto = z.infer<typeof createWorkspaceSchema>;
export type UpdateWorkspaceDto = z.infer<typeof updateWorkspaceSchema>;
export type SwitchWorkspaceDto = z.infer<typeof switchWorkspaceSchema>;
export type InviteMemberDto = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberRoleDto = z.infer<typeof updateMemberRoleSchema>;
export type InvitationTokenDto = z.infer<typeof invitationTokenSchema>;
