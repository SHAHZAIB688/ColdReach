# Development

## Prerequisites

- Node.js 22.22.3 or newer (required by the selected NestJS toolchain).
- npm 10 or newer.
- Docker with the Compose plugin.

## Initial setup

From the repository root:

```powershell
Copy-Item .env.example .env
npm install
npm run dev:infra
npm run db:generate
npm run db:migrate -- --name init
```

The sample environment values are for local development only and must be replaced
before any service is exposed outside a trusted local machine. `.env` is ignored
by Git. PostgreSQL and Redis data survive container restarts in named volumes.

## Run applications

Run each app in a separate terminal:

```powershell
npm run dev:web
npm run dev:api
npm run dev:worker
```

- Web: `http://localhost:3000`
- API health: `http://localhost:3001/api/v1/health`
- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`

The API and worker validate `DATABASE_URL` and `REDIS_URL` when starting. Web
defaults to the local API URL; override it with `NEXT_PUBLIC_API_URL`.

## Workspace commands

- `npm run build` — generate Prisma Client and build the shared package and apps.
- `npm run lint` — run root ESLint configuration.
- `npm run lint:workspaces` — run workspace-specific lint scripts.
- `npm run typecheck` — type-check configured workspaces.
- `npm run format` / `npm run format:check` — format or verify supported files.
- `npm run dev:infra` — start local PostgreSQL and Redis.
- `npm run infra:down` — stop local containers without deleting persistent data.

Review generated migrations before applying them to shared environments.

Database-specific validation, migration status, deployment migration, and seeding
commands are documented in [DATABASE.md](DATABASE.md). The development seed only
connects to localhost when `NODE_ENV=development`.

## Dependency and configuration rules

- Use npm for dependency installation and workspace scripts.
- Keep app-specific dependencies in that app's `package.json`; shared runtime
  contracts belong in `packages/shared`.
- Keep compiler options in the shared config package and override only when a
  runtime requires it.
- Validate environment at startup; add new variables to `.env.example` with
  clearly non-production values and document their purpose.
- Do not commit credentials, local data, generated build output, or Prisma Client.

## Current boundaries

The worker has no queue processors yet; its entrypoint is only the isolated NestJS
application shell. The API has a health check, not product endpoints. The Prisma
schema has no domain models or migrations. Feature routes, providers, integrations,
tests, deployment files, and production secrets management are deferred.
