# Authentication & Authorization Decision

## Decision: First-Party Opaque Session Cookies + Argon2id

ColdReach uses **first-party opaque session cookies** backed by PostgreSQL (`Session` model) and **Argon2id** password hashing (`argon2`), rather than stateless JWTs or third-party hosted auth.

### Rationale

1. **Schema compatibility**: The foundation database schema already models `User` and `Session` (`tokenHash` unique, `expiresAt`, `userId`) specifically for opaque server-side sessions.
2. **Immediate revocation**: Logout, password reset, password change, and session revocation immediately delete or update `Session` rows in PostgreSQL—something stateless JWTs cannot do without a separate denylist.
3. **XSS-resistant transport**: Session tokens are 32-byte cryptographically random values (`base64url`) stored as SHA-256 hashes in PostgreSQL and delivered only via `HttpOnly`, `SameSite=Lax`, `Path=/` cookies (`Secure` when `NODE_ENV=production`). Tokens are never exposed to `localStorage` or client-side JavaScript.
4. **Password security**: Passwords are hashed with **Argon2id** (`memoryCost: 65536` KiB / 64 MiB, `timeCost: 3`, `parallelism: 1`). Login performs a dummy Argon2id verification on unknown emails to reduce timing side-channels.
5. **Email verification & password reset**: Single-use, time-limited opaque tokens (`EmailVerificationToken` 24h, `PasswordResetToken` 1h) are stored hashed (SHA-256) in PostgreSQL. Resetting a password revokes all active sessions for that user.
6. **Rate limiting**: `@nestjs/throttler` enforces global request throttling and stricter per-minute limits on `/api/v1/auth/register`, `/login`, `/forgot-password`, `/reset-password`, `/verify-email`, and `/resend-verification`.

## Authorization (single owner)

- **Global auth guard**: `SessionAuthGuard` is registered as `APP_GUARD` in NestJS; all endpoints require a valid session unless explicitly marked `@Public()`.
- **Personal workspace resolution**: `OwnerAuthGuard` resolves the authenticated owner's personal workspace from their membership in PostgreSQL and exposes an `OwnerContext` (membership `id`, `workspaceId`, `userId`) to workspace-scoped endpoints. Clients never supply workspace IDs; scoping is derived server-side from the session.
- **Single-owner model**: ColdReach is a personal tool with a single owner account, so there is no role-based access control, invitations, or membership administration.
