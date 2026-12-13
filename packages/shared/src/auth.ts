export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  emailVerifiedAt: string | null;
  isPlatformAdmin?: boolean;
  createdAt: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface UpdateAccountRequest {
  name?: string;
  currentPassword?: string;
  newPassword?: string;
}

export interface AuthMessageResponse {
  message: string;
  /**
   * Populated only in non-production environments when no outbound mail transport
   * is configured, so developers can complete verification/reset flows locally.
   */
  devToken?: string;
}
