# ColdReach Production Deployment & Operations Guide

## 1. Environment Configuration Guide

Copy `.env.production.example` to `.env.production` and populate all secrets:

- **`DATABASE_URL` / `POSTGRES_*`**: PostgreSQL 16 connection string and credentials.
- **`REDIS_URL` / `REDIS_PASSWORD`**: Redis 7 URL with password authentication.
- **`CREDENTIALS_ENCRYPTION_KEY`** *(required in production)*: 32-byte hex (64 chars) or base64 key used for AES-256-GCM encryption of OAuth tokens and SMTP passwords. Generate with:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- **`WEB_ORIGIN` & `NEXT_PUBLIC_API_URL`**: Exact HTTPS origins for CORS and cookie authentication (`SameSite=Lax`, `Secure` when `NODE_ENV=production`).
- **`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REDIRECT_URI`**: Required if connecting Gmail accounts.
- **`MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` / `MICROSOFT_REDIRECT_URI`**: Required if connecting Microsoft 365 / Outlook accounts.
- **`STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `STRIPE_PRICE_*`**: Required for Stripe checkout, portal, and signed payment webhooks (`/api/v1/billing/webhooks/stripe`).

## 2. Production Deployment Guide

1. Provision a Linux host or container orchestrator with Docker and Docker Compose, behind a TLS-terminating reverse proxy (Nginx, Caddy, Cloudflare, or ALB) forwarding:
   - `https://app.coldreach.example` → `web:3000`
   - `https://api.coldreach.example` → `api:3001`
2. Build and start infrastructure first:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.production up -d postgres redis
   ```
3. Run database migrations (see Section 3).
4. Build and start `api`, `worker`, and `web`:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
   ```
5. Verify health endpoints:
   - Liveness: `GET /api/v1/health` → `{"status":"ok"}`
   - Readiness: `GET /api/v1/health/ready` → `{"status":"ok","database":"up"}`

## 3. Database Migration Guide

Never run `prisma migrate dev` in production. Apply committed migrations with:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm api \
  npx prisma migrate deploy --schema packages/database/prisma/schema.prisma
```

Check migration status at any time:
```bash
npx prisma migrate status --schema packages/database/prisma/schema.prisma
```

## 4. Backup and Restore Guide

### PostgreSQL Backup
Run automated daily `pg_dump` backups to encrypted off-host object storage:
```bash
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom > coldreach_$(date +%F_%H%M).dump
```

### PostgreSQL Restore
1. Stop `api` and `worker` containers to prevent writes during restore.
2. Restore the dump:
   ```bash
   cat coldreach_backup.dump | docker compose -f docker-compose.prod.yml exec -T postgres \
     pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists
   ```
3. Restart `api` and `worker`.

### Redis Persistence
`docker-compose.prod.yml` enables Redis AOF (`--appendonly yes`) backed by `coldreach_redis_data`. BullMQ jobs are persisted in Redis and mirrored by `EmailJob` state in PostgreSQL.

## 5. Worker Deployment Guide

- Run `@coldreach/worker` as a dedicated container/process (`apps/worker/Dockerfile`).
- Scale horizontally cautiously: each worker instance runs `EmailSendingProcessor` with `concurrency: 5` and `limiter: { max: 20, duration: 1000 }`, and `EmailVerificationProcessor` with `concurrency: 5`.
- Because `EmailJob` uses PostgreSQL `idempotencyKey` guards and per-account hourly/daily limits, multiple worker replicas will not double-send the same job.
- Monitor the `email-dead-letter` queue and `GET /api/v1/workspaces/:workspaceId/sending/dead-letter` for permanently failed jobs.

## 6. Troubleshooting Guide

- **API returns 401 on authenticated browser requests**: Verify `WEB_ORIGIN` matches the exact browser origin, HTTPS is used when `NODE_ENV=production` (because `Secure` cookies require HTTPS), and `credentials: 'include'` is not stripped by a proxy.
- **503 on `/api/v1/health/ready`**: PostgreSQL is unreachable or `DATABASE_URL` credentials are invalid.
- **Email jobs stuck in `SCHEDULED`**: Verify `@coldreach/worker` is running and connected to the same `REDIS_URL` as `@coldreach/api`, and check the account's `sendingWindowStart`/`sendingWindowEnd`/`sendingTimezone` and `isPaused` flag.
- **Stripe webhook returns 401**: Verify `STRIPE_WEBHOOK_SECRET` matches the endpoint signing secret and the reverse proxy does not alter the raw request body.
