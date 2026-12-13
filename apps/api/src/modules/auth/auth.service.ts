import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type {
  AuthMessageResponse,
  AuthSessionResponse,
  AuthUser,
  WorkspaceRole,
  WorkspaceSummary,
} from '@coldreach/shared';
import type { CookieOptions } from 'express';

import {
  generateOpaqueToken,
  hashOpaqueToken,
  hashPassword,
  normalizeEmail,
  verifyPassword,
} from '../../common/crypto/token.util.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { env } from '../../config/env.js';
import type {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  UpdateAccountDto,
  VerifyEmailDto,
} from './auth.schemas.js';

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

// Precomputed Argon2id dummy hash so invalid-email login attempts take comparable time.
const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  getSessionCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/',
      maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
    };
  }

  getClearCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/',
    };
  }

  private async getUserWorkspaces(userId: string): Promise<WorkspaceSummary[]> {
    const memberships = await this.prisma.client.workspaceMember.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: {
        role: true,
        workspace: {
          select: {
            id: true,
            name: true,
            slug: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    return memberships.map((membership) => ({
      id: membership.workspace.id,
      name: membership.workspace.name,
      slug: membership.workspace.slug,
      role: membership.role as WorkspaceRole,
      createdAt: membership.workspace.createdAt.toISOString(),
      updatedAt: membership.workspace.updatedAt.toISOString(),
    }));
  }

  private resolveActiveWorkspaceId(
    requestedWorkspaceId: string | null,
    workspaces: WorkspaceSummary[],
  ): string | null {
    if (requestedWorkspaceId && workspaces.some((w) => w.id === requestedWorkspaceId)) {
      return requestedWorkspaceId;
    }
    return workspaces[0]?.id ?? null;
  }

  private async createSession(
    userId: string,
    activeWorkspaceId: string | null,
  ): Promise<string> {
    const rawToken = generateOpaqueToken();
    const tokenHash = hashOpaqueToken(rawToken);
    const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

    await this.prisma.client.session.create({
      data: {
        userId,
        tokenHash,
        activeWorkspaceId,
        expiresAt,
      },
    });

    return rawToken;
  }

  private async getPlatformSettings(): Promise<{
    registrationEnabled: boolean;
    maintenanceMode: boolean;
  }> {
    const row = await this.prisma.client.platformSetting.findUnique({
      where: { id: 'global' },
      select: { registrationEnabled: true, maintenanceMode: true },
    });
    return {
      registrationEnabled: row?.registrationEnabled ?? true,
      maintenanceMode: row?.maintenanceMode ?? false,
    };
  }

  async register(
    dto: RegisterDto,
  ): Promise<{ sessionToken: string; session: AuthSessionResponse; devVerificationToken?: string }> {
    const email = normalizeEmail(dto.email);

    const settings = await this.getPlatformSettings();
    if (!settings.registrationEnabled) {
      throw new ForbiddenException(
        'New account registration is currently disabled by the platform administrator.',
      );
    }

    const existing = await this.prisma.client.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await hashPassword(dto.password);
    const rawVerificationToken = generateOpaqueToken();
    const verificationTokenHash = hashOpaqueToken(rawVerificationToken);
    const verificationExpiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);

    const user = await this.prisma.client.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email,
          name: dto.name ?? null,
          passwordHash,
        },
        select: {
          id: true,
          email: true,
          name: true,
          emailVerifiedAt: true,
          createdAt: true,
        },
      });

      await tx.emailVerificationToken.create({
        data: {
          userId: createdUser.id,
          email: createdUser.email,
          tokenHash: verificationTokenHash,
          expiresAt: verificationExpiresAt,
        },
      });

      return createdUser;
    });

    const sessionToken = await this.createSession(user.id, null);

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerifiedAt: null,
      createdAt: user.createdAt.toISOString(),
    };

    return {
      sessionToken,
      session: {
        user: authUser,
        activeWorkspaceId: null,
        workspaces: [],
      },
      ...(env.NODE_ENV !== 'production' ? { devVerificationToken: rawVerificationToken } : {}),
    };
  }

  async login(dto: LoginDto): Promise<{ sessionToken: string; session: AuthSessionResponse }> {
    const email = normalizeEmail(dto.email);
    const user = await this.prisma.client.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        passwordHash: true,
        emailVerifiedAt: true,
        isPlatformAdmin: true,
        createdAt: true,
      },
    });

    if (!user || !user.passwordHash) {
      await verifyPassword(DUMMY_PASSWORD_HASH, dto.password);
      throw new UnauthorizedException('Invalid email or password.');
    }

    const valid = await verifyPassword(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const settings = await this.getPlatformSettings();
    if (settings.maintenanceMode && !user.isPlatformAdmin) {
      throw new ServiceUnavailableException(
        'ColdReach is temporarily under maintenance. Please try again later.',
      );
    }

    const workspaces = await this.getUserWorkspaces(user.id);
    const activeWorkspaceId = this.resolveActiveWorkspaceId(null, workspaces);
    const sessionToken = await this.createSession(user.id, activeWorkspaceId);

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
      isPlatformAdmin: user.isPlatformAdmin,
      createdAt: user.createdAt.toISOString(),
    };

    if (user.isPlatformAdmin) {
      // Record privileged sign-ins in the platform audit trail. Failures here
      // must never block a valid login.
      await this.prisma.client.auditLog
        .create({
          data: {
            actorUserId: user.id,
            action: 'admin.login',
            entityType: 'User',
            entityId: user.id,
            metadata: { targetEmail: user.email, result: 'success' },
          },
        })
        .catch(() => undefined);
    }

    return {
      sessionToken,
      session: {
        user: authUser,
        activeWorkspaceId,
        workspaces,
      },
    };
  }

  async logout(sessionId: string): Promise<AuthMessageResponse> {
    await this.prisma.client.session.deleteMany({
      where: { id: sessionId },
    });
    return { message: 'Logged out successfully.' };
  }

  async getSessionState(
    user: AuthUser,
    activeWorkspaceId: string | null,
  ): Promise<AuthSessionResponse> {
    const workspaces = await this.getUserWorkspaces(user.id);
    const resolvedWorkspaceId = this.resolveActiveWorkspaceId(activeWorkspaceId, workspaces);
    return {
      user,
      activeWorkspaceId: resolvedWorkspaceId,
      workspaces,
    };
  }

  async updateAccount(
    userId: string,
    sessionId: string,
    dto: UpdateAccountDto,
  ): Promise<AuthUser> {
    const existing = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        passwordHash: true,
      },
    });

    if (!existing) {
      throw new UnauthorizedException('User account not found.');
    }

    let nextPasswordHash: string | undefined;
    if (dto.newPassword) {
      if (!existing.passwordHash || !dto.currentPassword) {
        throw new BadRequestException('Current password is required.');
      }
      const matches = await verifyPassword(existing.passwordHash, dto.currentPassword);
      if (!matches) {
        throw new UnauthorizedException('Current password is incorrect.');
      }
      nextPasswordHash = await hashPassword(dto.newPassword);
    }

    const updated = await this.prisma.client.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
        },
        select: {
          id: true,
          email: true,
          name: true,
          emailVerifiedAt: true,
          createdAt: true,
        },
      });

      if (nextPasswordHash) {
        await tx.session.deleteMany({
          where: {
            userId,
            id: { not: sessionId },
          },
        });
      }

      return user;
    });

    return {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      emailVerifiedAt: updated.emailVerifiedAt ? updated.emailVerifiedAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<AuthMessageResponse> {
    const tokenHash = hashOpaqueToken(dto.token);
    const record = await this.prisma.client.emailVerificationToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        usedAt: true,
      },
    });

    if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('Verification token is invalid or has expired.');
    }

    const now = new Date();
    await this.prisma.client.$transaction([
      this.prisma.client.emailVerificationToken.update({
        where: { id: record.id },
        data: { usedAt: now },
      }),
      this.prisma.client.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: now },
      }),
    ]);

    return { message: 'Email verified successfully.' };
  }

  async resendVerification(user: AuthUser): Promise<AuthMessageResponse> {
    if (user.emailVerifiedAt) {
      return { message: 'Email is already verified.' };
    }

    const rawToken = generateOpaqueToken();
    const tokenHash = hashOpaqueToken(rawToken);
    const expiresAt = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);

    await this.prisma.client.$transaction([
      this.prisma.client.emailVerificationToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      this.prisma.client.emailVerificationToken.create({
        data: {
          userId: user.id,
          email: user.email,
          tokenHash,
          expiresAt,
        },
      }),
    ]);

    return {
      message: 'Verification instructions have been sent to your email.',
      ...(env.NODE_ENV !== 'production' ? { devToken: rawToken } : {}),
    };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<AuthMessageResponse> {
    const email = normalizeEmail(dto.email);
    const user = await this.prisma.client.user.findUnique({
      where: { email },
      select: { id: true },
    });

    let devToken: string | undefined;

    if (user) {
      const rawToken = generateOpaqueToken();
      const tokenHash = hashOpaqueToken(rawToken);
      const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

      await this.prisma.client.$transaction([
        this.prisma.client.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: new Date() },
        }),
        this.prisma.client.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
          },
        }),
      ]);

      if (env.NODE_ENV !== 'production') {
        devToken = rawToken;
      }
    }

    return {
      message: 'If an account exists for that email, a password reset link has been sent.',
      ...(devToken ? { devToken } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<AuthMessageResponse> {
    const tokenHash = hashOpaqueToken(dto.token);
    const record = await this.prisma.client.passwordResetToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        usedAt: true,
      },
    });

    if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('Password reset token is invalid or has expired.');
    }

    const passwordHash = await hashPassword(dto.password);
    const now = new Date();

    await this.prisma.client.$transaction([
      this.prisma.client.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: now },
      }),
      this.prisma.client.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.client.session.deleteMany({
        where: { userId: record.userId },
      }),
    ]);

    return { message: 'Password has been reset successfully. Please sign in again.' };
  }
}
