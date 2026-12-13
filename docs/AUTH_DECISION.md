# Authentication & Multi-Tenant Workspace Decision

## Decision: First-Party Opaque Session Cookies + Argon2id

ColdReach uses **first-party opaque session cookies** backed by PostgreSQL (`Session` model) and **Argon2id** password hashing (`argon2`), rather than stateless JWTs or third-party hosted auth.

### Rationale

1. **Schema compatibility**: The foundation database schema already models `User` and `Session` (`tokenHash` unique, `expiresAt`, `userId`) specifically for opaque server-side sessions.
2. **Immediate revocation**: Logout, password reset, password change, and member removal immediately delete or update `Session` rows in PostgreSQL—something stateless JWTs cannot do without a separate denylist.
3. **XSS-resistant transport**: Session tokens are 32-byte cryptographically random values (`base64url`) stored as SHA-256 hashes in PostgreSQL and delivered only via `HttpOnly`, `SameSite=Lax`, `Path=/` cookies (`Secure` when `NODE_ENV=production`). Tokens are never exposed to `localStorage` or client-side JavaScript.
4. **Password security**: Passwords are hashed with **Argon2id** (`memoryCost: 65536` KiB / 64 MiB, `timeCost: 3`, `parallelism: 1`). Login performs a dummy Argon2id verification on unknown emails to reduce timing side-channels.
5. **Email verification & password reset**: Single-use, time-limited opaque tokens (`EmailVerificationToken` 24h, `PasswordResetToken` 1h) are stored hashed (SHA-256) in PostgreSQL. Resetting a password revokes all active sessions for that user.
6. **Rate limiting**: `@nestjs/throttler` enforces global request throttling and stricter per-minute limits on `/api/v1/auth/register`, `/login`, `/forgot-password`, `/reset-password`, `/verify-email`, and `/resend-verification`.

## Multi-Tenant Isolation & RBAC

- **Global auth guard**: `SessionAuthGuard` is registered as `APP_GUARD` in NestJS; all endpoints require a valid session unless explicitly marked `@Public()`.
- **Membership validation**: `WorkspaceMemberGuard` validates `WorkspaceMember` (`workspaceId_userId`) in PostgreSQL on every workspace-scoped endpoint. Client-supplied workspace IDs (route params or `X-Workspace-Id` / switch requests) are never trusted without a database membership check.
- **Role-based access control**: `WorkspaceRolesGuard` + `@WorkspaceRoles(...)` enforce `OWNER`, `ADMIN`, `MEMBER` (and `VIEWER` from the existing enum):
  - `OWNER`: Full workspace control, role management, member removal, workspace settings, invitations. Cannot demote or remove the last owner.
  - `ADMIN`: Workspace settings, invite members (`ADMIN`, `MEMBER`, `VIEWER`), revoke invitations, remove `MEMBER`/`VIEWER` (cannot remove `OWNER` or other `ADMIN`s).
  - `MEMBER`: View workspace and members, leave workspace.
