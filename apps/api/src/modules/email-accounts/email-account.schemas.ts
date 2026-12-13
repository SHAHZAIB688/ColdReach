import { z } from 'zod';

export const oauthProviderSchema = z.enum(['GMAIL', 'MICROSOFT']);

export const completeOAuthSchema = z.object({
  code: z.string().trim().min(1, 'Authorization code is required.').max(2048),
  state: z.string().trim().min(10, 'OAuth state is required.').max(512),
});

export const connectSmtpSchema = z.object({
  emailAddress: z.string().trim().email('Please provide a valid sender email address.').max(255),
  displayName: z
    .string()
    .trim()
    .max(120)
    .transform((v) => (v.length === 0 ? null : v))
    .nullable()
    .optional(),
  host: z.string().trim().min(1, 'SMTP host is required.').max(255),
  port: z.coerce.number().int().min(1).max(65535),
  username: z.string().trim().min(1, 'SMTP username is required.').max(255),
  password: z.string().min(1, 'SMTP password is required.').max(512),
  tlsMode: z.enum(['STARTTLS', 'TLS', 'NONE']).default('STARTTLS'),
});

export type CompleteOAuthDto = z.infer<typeof completeOAuthSchema>;
export type ConnectSmtpDto = z.infer<typeof connectSmtpSchema>;
