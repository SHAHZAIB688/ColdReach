import type {
  AuthMessageResponse,
  AuthSessionResponse,
  AuthUser,
  ForgotPasswordRequest,
  LoginRequest,
  ResetPasswordRequest,
  UpdateAccountRequest,
  VerifyEmailRequest,
} from '@coldreach/shared';

import { apiFetch } from '@/lib/api-client';

export const authApi = {
  getSession: () => apiFetch<AuthSessionResponse>('auth/me'),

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
