# Requirements

## Product direction

ColdReach is planned as a scalable, multi-tenant cold email SaaS platform. This
phase establishes the engineering foundation only and does not implement campaign,
lead-management, sending, billing, or other product workflows.

## Technology

- Frontend: Next.js 16 App Router, React, TypeScript, Tailwind CSS 4,
  shadcn/ui conventions, React Hook Form, Zod, and TanStack Query.
- Backend: NestJS 11, TypeScript, REST, Prisma, and PostgreSQL.
- Background work: Redis, BullMQ, and a separately deployable worker app.
- Repository and local services: npm workspaces, Docker Compose, and GitHub.

## Foundation requirements

- Keep web, API, and worker as separate deployable applications.
- Keep shared contracts framework-independent and avoid circular imports.
- Centralize strict TypeScript and code-formatting conventions.
- Validate application environment variables at process startup.
- Keep credentials out of tracked files; provide local-only placeholders.
- Provide persistent local PostgreSQL and Redis services with health checks.
- Defer complete business logic and feature implementation to later phases.

## Planned API modules

Authentication, Users, Workspaces, Leads, Lead Lists, Email Accounts, Campaigns,
Sequences, Email Sending, Email Verification, Inbox, Analytics, Billing, and
Webhooks. These modules are documented architecture targets and are not implemented
in this foundation.

## Quality attributes

Maintainability and strict typing; clear dependency direction; tenant isolation
designed into future data access; independently scalable API and worker processes;
observable, validated startup configuration; and reproducible local development.
