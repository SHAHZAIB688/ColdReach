# ColdReach

ColdReach is a multi-tenant cold email SaaS platform. This repository contains the
initial development foundation; product workflows and business logic are intentionally
not implemented in this phase.

## Workspaces

- `apps/web` — Next.js App Router frontend and client-side data/query foundation.
- `apps/api` — NestJS REST API and modular backend boundary.
- `apps/worker` — isolated NestJS application for future BullMQ processors.
- `packages/database` — Prisma schema, generated client, and database commands.
- `packages/shared` — framework-independent API contracts shared across apps.
- `packages/config` — shared TypeScript configuration.
- `docs` — requirements, architecture, roadmap, and development procedures.

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for setup and commands, and
[docs/DATABASE.md](docs/DATABASE.md) for schema, tenant isolation, migrations, and
seed details.

## Quick start

Requirements: Node.js 22.22.3 or newer, npm 10 or newer, and Docker Compose.

1. Copy `.env.example` to `.env`. The included values are local-development
   placeholders only.
2. Install dependencies with `npm install`.
3. Start PostgreSQL and Redis: `npm run dev:infra`.
4. Generate the Prisma client: `npm run prisma:generate --workspace=@coldreach/database`.
5. Apply the local database migration: `npm run db:migrate -- --name init`.
6. Start an app with `npm run dev:web`, `npm run dev:api`, or
   `npm run dev:worker`.

The API health endpoint is available at `http://localhost:3001/api/v1/health`.
The web app is at `http://localhost:3000`.

## Quality checks

- `npm run lint`
- `npm run typecheck`
- `npm run build`
- `npm run format:check`

The worker is only an application shell. Queue registrations, processors, retries,
and production deployment are future work.
