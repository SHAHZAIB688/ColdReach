import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type {
  ApiSuccess,
  AuthMessageResponse,
  AuthSessionResponse,
  AuthUser,
} from '@coldreach/shared';
import type { Response } from 'express';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { env } from '../../config/env.js';
import {
  CurrentSession,
  CurrentUser,
  Public,
  type AuthenticatedSession,
} from './auth.decorators.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateAccountSchema,
  verifyEmailSchema,
  type ForgotPasswordDto,
  type LoginDto,
  type RegisterDto,
  type ResetPasswordDto,
  type UpdateAccountDto,
  type VerifyEmailDto,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccess<AuthSessionResponse & { devVerificationToken?: string }>> {
    const result = await this.authService.register(dto);
    res.cookie(
      env.SESSION_COOKIE_NAME,
      result.sessionToken,
      this.authService.getSessionCookieOptions(),
    );
    return {
      data: {
        ...result.session,
        ...(result.devVerificationToken
          ? { devVerificationToken: result.devVerificationToken }
          : {}),
      },
    };
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccess<AuthSessionResponse>> {
    const result = await this.authService.login(dto);
    res.cookie(
      env.SESSION_COOKIE_NAME,
      result.sessionToken,
      this.authService.getSessionCookieOptions(),
    );
    return { data: result.session };
  }

  @HttpCode(HttpStatus.OK)
  @Post('logout')
  async logout(
    @CurrentSession() session: AuthenticatedSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiSuccess<AuthMessageResponse>> {
    const result = await this.authService.logout(session.id);
    res.clearCookie(env.SESSION_COOKIE_NAME, this.authService.getClearCookieOptions());
    return { data: result };
  }

  @Get('me')
  async me(
    @CurrentUser() user: AuthUser,
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<ApiSuccess<AuthSessionResponse>> {
    const data = await this.authService.getSessionState(user, session.activeWorkspaceId);
    return { data };
  }

  @Patch('account')
  async updateAccount(
    @CurrentUser() user: AuthUser,
    @CurrentSession() session: AuthenticatedSession,
    @Body(new ZodValidationPipe(updateAccountSchema)) dto: UpdateAccountDto,
  ): Promise<ApiSuccess<AuthUser>> {
    const updatedUser = await this.authService.updateAccount(user.id, session.id, dto);
    return { data: updatedUser };
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(HttpStatus.OK)
  @Post('verify-email')
  async verifyEmail(
    @Body(new ZodValidationPipe(verifyEmailSchema)) dto: VerifyEmailDto,
  ): Promise<ApiSuccess<AuthMessageResponse>> {
    const result = await this.authService.verifyEmail(dto);
    return { data: result };
  }

  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @HttpCode(HttpStatus.OK)
  @Post('resend-verification')
  async resendVerification(
    @CurrentUser() user: AuthUser,
  ): Promise<ApiSuccess<AuthMessageResponse>> {
    const result = await this.authService.resendVerification(user);
    return { data: result };
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @HttpCode(HttpStatus.OK)
  @Post('forgot-password')
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) dto: ForgotPasswordDto,
  ): Promise<ApiSuccess<AuthMessageResponse>> {
    const result = await this.authService.forgotPassword(dto);
    return { data: result };
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @HttpCode(HttpStatus.OK)
  @Post('reset-password')
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) dto: ResetPasswordDto,
  ): Promise<ApiSuccess<AuthMessageResponse>> {
    const result = await this.authService.resetPassword(dto);
    return { data: result };
  }
}
