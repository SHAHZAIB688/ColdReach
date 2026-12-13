# Roadmap

## Phase 1 — Architecture and foundation

- Establish npm workspaces and strict shared TypeScript configuration.
- Add minimal Next.js, NestJS API, and dedicated worker application shells.
- Configure Prisma/PostgreSQL, Redis/BullMQ dependencies, environment validation,
  linting, formatting, and local Docker Compose services.
- Document ownership boundaries and future feature phases.

## Phase 2 — Database architecture (current)

- Define tenant-scoped Prisma models, constraints, indexes, migrations, and
  local-only seed data.
- Verify schema/client generation, document deletion and credential-encryption
  expectations, and prepare deployment migration commands.

## Phase 3 — Identity and tenant workflows

- Select an authentication implementation and build sign-in/session lifecycle.
- Implement authorization, workspace context, memberships, invitations, and
  tenant-scoped access patterns.
- Add API and integration tests for isolation and access control.

## Phase 4 — Lead and sending-account management

- Implement lead import, deduplication, list management, email-account connections,
  verification provider boundaries, and auditability.

## Phase 5 — Campaign and sequence workflows

- Implement campaign/sequence authoring, validation, scheduling, and enrollment.
- Add BullMQ producers and worker processors with idempotency, throttling, retry,
  and failure-handling policies.

## Phase 6 — Inbox, analytics, and webhooks

- Add reply/inbox ingestion, activity reporting, analytics aggregation, and
  authenticated webhook delivery/consumption.

## Phase 7 — Billing and production readiness

- Add billing plans and entitlements; production deployment, observability,
  backups, security reviews, load testing, and operational runbooks.

Each phase should add its own acceptance criteria, migrations, tests, and updated
documentation. Do not treat this roadmap as authorization to begin a later phase.
