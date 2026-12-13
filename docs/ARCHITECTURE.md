# Architecture

## Repository boundaries

The repository is an npm-workspaces monorepo. `apps/web`, `apps/api`, and
`apps/worker` are independently runnable/deployable applications. Packages are
consumed through explicit workspace dependencies, and apps do not import one
another's source.

```text
apps/
  web/                 Next.js UI, routes, feature modules, API client, query setup
  api/                 NestJS REST API, validation, and domain modules
  worker/              NestJS application context for asynchronous processors
packages/
  config/              Shared TypeScript compiler configurations
  database/            Prisma schema, client generation, and database commands
  shared/              Framework-independent API contracts
docs/                  Requirements, architecture, roadmap, and development guide
```

## Dependency direction

- `web` may depend on `shared`; it does not depend on NestJS or the worker.
- `api` may depend on `shared` and `database`.
- `worker` may depend on `shared` and `database`.
- `shared` is framework- and persistence-independent.
- `database` owns persistence schema/client setup; it does not import apps.
- `config` provides compiler settings and has no runtime dependencies.

Keep business rules in backend domain/application modules, not in UI components,
controllers, or the worker transport layer. Shared packages are for stable contracts
and infrastructure boundaries, not a second home for feature logic.

## Backend module plan

The API uses NestJS feature modules under `apps/api/src/modules`. Planned modules:
Authentication, Users, Workspaces, Leads, Lead Lists, Email Accounts, Campaigns,
Sequences, Email Sending, Email Verification, Inbox, Analytics, Billing, and
Webhooks. Each module should own its controller, application services, DTO/schema
validation, and persistence interactions. Domain modules should depend on explicit
providers rather than importing one another's internals.

The REST API is version-prefixed at `/api/v1`. A small health endpoint is included
to verify the API shell. Database and Redis environment values are validated at
startup; domain integrations are deferred.

## Frontend structure

The `apps/web/src` tree is organized for the App Router:

- `app/` — routes, root layout, global styles, and application providers.
- `components/` — shared presentation; generated shadcn components go in `ui/`.
- `features/` — feature-owned UI, hooks, schemas, and types.
- `hooks/` — hooks genuinely shared by multiple features.
- `lib/` — API URL/client helpers and general utilities.
- `schemas/` — validation schemas shared across features.
- `types/` — public types re-exported from shared contracts.

TanStack Query is configured at the root provider. shadcn/ui is configured through
`components.json`; components are added only when a feature needs them.

## Worker and queue boundaries

The worker is a separate NestJS application and includes BullMQ dependencies.
Queue names, producers, processors, concurrency, retry policies, and dead-letter
handling will be designed with the relevant feature phases. The foundation does
not register queues or perform background work.

## Persistence and tenancy

`packages/database` owns the Prisma schema, migrations, generated client, and
PostgreSQL adapter. Prisma 7's configuration supplies the connection URL.
Tenant-owned models include a required workspace ID and use compound foreign keys
to prevent cross-workspace references. See [DATABASE.md](DATABASE.md) for the
relationship, deletion, encryption, and migration details.

## Configuration and quality

Shared strict TypeScript options live in `packages/config/tsconfig`. Next and Nest
extend runtime-specific variants. Zod schemas validate app-specific environment
variables. ESLint and Prettier are configured at the root. Environment values
belong in ignored local `.env` files, never committed credentials.

## Local topology

Docker Compose runs PostgreSQL and Redis with named persistent volumes and health
checks. Applications run on the host in development. Compose uses clearly marked
local-only defaults; replace them before exposing services beyond a developer
machine.
