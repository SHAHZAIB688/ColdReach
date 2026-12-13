import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { createPrismaClient } from '@coldreach/database';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

const prisma = createPrismaClient(url);

const tables = await prisma.$queryRawUnsafe<{ tablename: string }[]>(
  `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
);

const snapshot: Record<string, unknown[]> = {};
for (const { tablename } of tables) {
  snapshot[tablename] = await prisma.$queryRawUnsafe(`SELECT * FROM "${tablename}"`);
}

const replacer = (_k: string, v: unknown) => (typeof v === 'bigint' ? v.toString() : v);
const outDir = resolve(process.cwd(), 'backups');
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outFile = resolve(outDir, `phaseb-pre-snapshot-${stamp}.json`);
writeFileSync(outFile, JSON.stringify(snapshot, replacer, 2));

console.log('Snapshot written:', outFile);
for (const [t, rows] of Object.entries(snapshot)) console.log(`  ${t}: ${rows.length}`);

type Row = Record<string, any>;
const get = (t: string) => (snapshot[t] ?? []) as Row[];
const dup = (rows: Row[], key: (r: Row) => string | null) => {
  const m = new Map<string, number>();
  for (const r of rows) {
    const k = key(r);
    if (k == null || k === '') continue;
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].filter(([, n]) => n > 1);
};

console.log('\n--- duplicate (global-unique blockers) ---');
console.log('Lead email:', dup(get('Lead'), (r) => (r.email ?? '').toLowerCase()));
console.log('EmailAccount emailAddress:', dup(get('EmailAccount'), (r) => (r.emailAddress ?? '').toLowerCase()));
console.log('LeadList name:', dup(get('LeadList'), (r) => (r.name ?? '').toLowerCase()));
console.log('Suppression email:', dup(get('Suppression'), (r) => (r.email ?? '').toLowerCase()));
console.log('EmailJob idempotencyKey:', dup(get('EmailJob'), (r) => r.idempotencyKey ?? null));
console.log('EmailEvent providerEventId:', dup(get('EmailEvent'), (r) => r.providerEventId ?? null));
console.log(
  'EmailMessage (account,providerMessageId):',
  dup(get('EmailMessage'), (r) => (r.providerMessageId ? `${r.emailAccountId}|${r.providerMessageId}` : null)),
);
console.log(
  'Conversation (account,providerThreadId):',
  dup(get('Conversation'), (r) => (r.providerThreadId ? `${r.emailAccountId}|${r.providerThreadId}` : null)),
);

console.log('\n--- ownership ---');
console.log('Workspaces:', get('Workspace').map((w) => ({ id: w.id, slug: w.slug, name: w.name })));
console.log('Memberships:', get('WorkspaceMember').map((m) => ({ userId: m.userId, workspaceId: m.workspaceId, role: m.role })));
console.log('Users:', get('User').map((u) => ({ id: u.id, email: u.email, isPlatformAdmin: u.isPlatformAdmin })));
console.log(
  'Lead workspace distribution:',
  [...get('Lead').reduce((m, r) => m.set(r.workspaceId, (m.get(r.workspaceId) ?? 0) + 1), new Map<string, number>())],
);

console.log('\n--- orphans (rows whose workspaceId has no Workspace) ---');
const wsIds = new Set(get('Workspace').map((w) => w.id));
const wsTables = [
  'Lead', 'LeadList', 'LeadListMember', 'EmailAccount', 'Campaign', 'Sequence', 'SequenceStep',
  'CampaignLead', 'EmailJob', 'EmailEvent', 'Conversation', 'EmailMessage', 'Suppression',
  'UsageRecord', 'EmailVerificationResult', 'OAuthState',
];
for (const t of wsTables) {
  const bad = get(t).filter((r) => r.workspaceId && !wsIds.has(r.workspaceId)).length;
  if (bad) console.log(`  ${t}: ${bad}`);
}
console.log('  (no output above = clean)');

await prisma.$disconnect();
