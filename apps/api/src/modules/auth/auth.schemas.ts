import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password must be at most 128 characters long.');

export const registerSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.').max(255),
  password: passwordSchema,
  name: z.string().trim().min(1, 'Name cannot be empty.').max(120).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.').max(255),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address.').max(255),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Invalid reset token.').max(256),
  password: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(10, 'Invalid verification token.').max(256),
});

export const updateAccountSchema = z
  .object({
    name: z.string().trim().min(1, 'Name cannot be empty.').max(120).optional(),
    currentPassword: z.string().min(1).max(128).optional(),
    newPassword: passwordSchema.optional(),
  })
  .refine(
    (data) => {
      if (data.newPassword && !data.currentPassword) {
        return false;
      }
      return true;
    },
    {
      message: 'Current password is required to set a new password.',
      path: ['currentPassword'],
    },
  );

export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
export type VerifyEmailDto = z.infer<typeof verifyEmailSchema>;
export type UpdateAccountDto = z.infer<typeof updateAccountSchema>;
