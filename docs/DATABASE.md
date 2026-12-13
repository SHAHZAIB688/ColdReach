# Database

## Package and connection

`packages/database` owns the Prisma 7 schema, generated client, PostgreSQL adapter,
initial migration, and development seed. Prisma 7 reads `DATABASE_URL` from
`prisma.config.ts`; applications that instantiate a client should use
`createPrismaClient(connectionString)` from `@coldreach/database` so the PostgreSQL
driver adapter is configured.

All persisted instants use PostgreSQL `timestamptz(3)`. PostgreSQL stores these
values as instants (independent of the original offset); applications should
serialize and display them in UTC unless a user-selected display timezone applies.

## Tenant isolation and relations

`User` is a global identity. `Session` belongs to a user and stores only a unique
hash of an opaque session token. Authentication provider accounts are intentionally
not modeled before an authentication implementation is selected.

`Workspace` is the tenant root and is scoped by its own primary key. Every
workspace-owned model other than that root has a required `workspaceId`, including
join, job, event, usage, audit, and billing records. Memberships connect a global
user to a workspace and carry the tenant role.
Invitations are workspace-scoped and can only be created by an existing member of
that same workspace.

Tenant-owned entities publish compound unique keys containing `(id, workspaceId)`.
Relations between tenant-owned entities reference those compound keys, making
cross-workspace references invalid at the database layer rather than relying only
on application filters. This applies to leads and lists, campaigns and their lead
lists/accounts, sequence steps and campaigns, campaign enrollment and jobs, and
conversations/messages and their leads/accounts.

Relationship outline:

- Workspace → members, invitations, leads, lead lists, email accounts, campaigns,
  suppressions, billing, usage, and audit records.
- Lead ↔ LeadList through `LeadListMember`; a lead can be enrolled in campaigns
  through `CampaignLead`.
- Campaign → optional lead list and sending account; Campaign → one Sequence →
  ordered SequenceSteps; CampaignLead → EmailJobs.
- EmailJob → optional SequenceStep and sending account; EmailEvents record
  provider/job activity.
- Conversation → one workspace lead and sending account → EmailMessages.
- Subscription is one-per-workspace; UsageRecords and AuditLogs are
  workspace-scoped append-oriented records.

## Deletion behavior

Deleting a workspace cascades its tenant data. Removing a lead, list, campaign,
sequence, conversation, or sending account cascades dependent membership,
enrollment, step, job, and message records as appropriate. Treat sending accounts
and referenced lead lists as archive/disconnect-only in application workflows
unless the user confirms the associated campaign and conversation history should
also be deleted. Removing a membership cascades invitations created by that member.
Global users cannot be deleted while they are workspace members; remove
memberships explicitly first.

Sessions cascade when their user is deleted. Events cascade with their referenced
job/message, while audit records remain until their workspace is deleted. Deleting
an actor user sets the audit actor reference to null without erasing the audit
record. Application retention policies and data subject deletion workflows are
future work and must preserve compliance requirements.

## Credentials and privacy

`EmailAccount` has no plaintext password, access-token, or refresh-token columns.
`credentialsCiphertext` stores encrypted provider credentials; `credentialsNonce`
stores the nonce/IV and `credentialsKeyVersion` identifies the externally managed
key version. The authenticated-encryption tag must be included in the ciphertext.
Use envelope encryption with a KMS or secrets-management service in application
code; never commit encryption keys, write decrypted values to logs, or include
credential payloads in event/audit metadata. Credential encryption/decryption and
key rotation are not implemented in this phase.

Lead/contact addresses and message bodies are necessary product data and remain
tenant-scoped. Avoid copying message content into events, usage rows, or audit
metadata. Retention, export, erasure, and a platform-wide suppression policy need
explicit product/compliance decisions; the current suppression model is
workspace-scoped.

`customFields`, provider event metadata, and audit metadata are JSON extension
points. Callers must allowlist and redact data before persistence; they must never
contain provider credentials, raw session tokens, or unnecessary personal data.

## Migrations and seed

After starting the local database (`npm run dev:infra`) and copying `.env.example`
to `.env`, use:

```powershell
npm run db:validate
npm run db:generate
npm run db:migrate -- --name init
npm run db:migrate:status
$env:NODE_ENV = 'development'
npm run db:seed
```

`db:migrate` runs Prisma Migrate in development and creates/applies migrations.
Commit the generated `packages/database/prisma/migrations/` SQL and migration lock
file. For deployed environments, apply committed migrations with
`npm run db:migrate:deploy`; do not run development migration generation in
production. `db:seed` is idempotent and only runs when `NODE_ENV=development` and
the database hostname is localhost/loopback. It creates synthetic development
user/workspace/lead/list data only, and stores no authentication credentials.

The Prisma schema can be validated and the generated client type-checked without a
running PostgreSQL server. Migration application/status and seed execution require
a reachable PostgreSQL instance.
