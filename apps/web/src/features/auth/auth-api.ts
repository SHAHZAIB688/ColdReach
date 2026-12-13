import type {
  AuthMessageResponse,
  AuthSessionResponse,
  AuthUser,
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
  UpdateAccountRequest,
  VerifyEmailRequest,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export type RegisterResponse = AuthSessionResponse & {
  devVerificationToken?: string;
};

export const authApi = {
  getSession: () => apiFetch<AuthSessionResponse>('auth/me'),

  register: (input: RegisterRequest) =>
    apiFetch<RegisterResponse>('auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  login: (input: LoginRequest) =>
    apiFetch<AuthSessionResponse>('auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  logout: () =>
    apiFetch<AuthMessageResponse>('auth/logout', {
      method: 'POST',
    }),

  updateAccount: (input: UpdateAccountRequest) =>
    apiFetch<AuthUser>('auth/account', {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),

  verifyEmail: (input: VerifyEmailRequest) =>
    apiFetch<AuthMessageResponse>('auth/verify-email', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  resendVerification: () =>
    apiFetch<AuthMessageResponse>('auth/resend-verification', {
      method: 'POST',
    }),

  forgotPassword: (input: ForgotPasswordRequest) =>
    apiFetch<AuthMessageResponse>('auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  resetPassword: (input: ResetPasswordRequest) =>
    apiFetch<AuthMessageResponse>('auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
