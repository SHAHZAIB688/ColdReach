import assert from 'node:assert/strict';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, it } from 'node:test';

import type { PrismaService } from '../../../common/prisma/prisma.service.js';
import type { WorkspaceMembershipContext } from '../../workspaces/workspace.decorators.js';
import {
  WorkspaceMemberGuard,
  WorkspaceRolesGuard,
} from '../../workspaces/workspace.guards.js';
import { parseCsv, serializeCsv, suggestColumnMapping } from '../csv.util.js';
import { LeadService } from '../lead.service.js';

function createActor(role: WorkspaceMembershipContext['role'] = 'MEMBER'): WorkspaceMembershipContext {
  return {
    id: 'mem-1',
    workspaceId: 'ws-1',
    userId: 'user-1',
    role,
    workspace: {
      id: 'ws-1',
      name: 'Test Workspace',
      slug: 'test-workspace',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };
}

describe('CSV utility edge cases', () => {
  it('parses BOM, CRLF, quoted commas, escaped quotes, and embedded newlines', () => {
    const csv =
      '\uFEFFEmail,First Name,Company,Notes\r\n' +
      '"alice@example.com","Alice","Acme, Inc.","Line 1\n""Quoted"" Line 2"\r\n' +
      'bob@example.com,Bob,Foundry,Simple\r\n';

    const parsed = parseCsv(csv);
    assert.deepEqual(parsed.headers, ['Email', 'First Name', 'Company', 'Notes']);
    assert.equal(parsed.rows.length, 2);
    assert.equal(parsed.rows[0]?.Company, 'Acme, Inc.');
    assert.equal(parsed.rows[0]?.Notes, 'Line 1\n"Quoted" Line 2');
    assert.equal(parsed.rows[1]?.Email, 'bob@example.com');
  });

  it('throws on unclosed quotes or empty CSV', () => {
    assert.throws(() => parseCsv('email,name\n"unclosed@example.com,Test'), /unclosed/);
    assert.throws(() => parseCsv('   \n  '), /empty/);
  });

  it('suggests column mappings and neutralizes formula injection on export', () => {
    const mapping = suggestColumnMapping(['Work Email', 'First Name', 'Domain', 'Custom Col']);
    assert.deepEqual(mapping, {
      'Work Email': 'email',
      'First Name': 'firstName',
      Domain: 'website',
      'Custom Col': 'custom',
    });

    const exported = serializeCsv(['email', 'company'], [
      { email: 'a@b.com', company: '=CMD()' },
    ]);
    assert.match(exported, /'=CMD\(\)/);
  });
});

describe('LeadService CSV import, duplicates, batching, and pagination', () => {
  it('detects in-file & workspace duplicates, reports invalid rows, and batches 1250 rows', async () => {
    const createManyBatches: number[] = [];
    const existingInWorkspace = new Set(['existing@example.com']);

    const mockPrisma = {
      client: {
        leadList: {
          findMany: async () => [{ id: 'list-1' }],
        },
        lead: {
          findMany: async (args: { where: { email?: { in: string[] } } }) => {
            const emails = args.where.email?.in ?? [];
            return emails
              .filter((e) => existingInWorkspace.has(e))
              .map((email) => ({ id: `id-${email}`, email }));
          },
          createMany: async (args: { data: Array<{ email: string }> }) => {
            createManyBatches.push(args.data.length);
            return { count: args.data.length };
          },
        },
        leadListMember: {
          createMany: async () => ({ count: 0 }),
        },
        auditLog: {
          create: async () => ({ id: 'audit-1' }),
        },
      },
    } as unknown as PrismaService;

    const service = new LeadService(mockPrisma);

    const lines = ['email,first_name'];
    lines.push('not-an-email,BadRow'); // invalid
    lines.push('existing@example.com,Existing'); // workspace duplicate
    lines.push('dup@example.com,FirstDup');
    lines.push('DUP@example.com,SecondDup'); // in-file duplicate

    for (let i = 0; i < 1249; i += 1) {
      lines.push(`lead${i}@bulk.example,Lead${i}`);
    }

    const summary = await service.importCsv(createActor('ADMIN'), {
      csvContent: lines.join('\n'),
      mapping: { email: 'email', first_name: 'firstName' },
    });

    assert.equal(summary.totalRows, 1253);
    assert.equal(summary.invalidCount, 1);
    assert.equal(summary.errors[0]?.rowNumber, 2);
    assert.equal(summary.duplicateInFileCount, 1);
    assert.equal(summary.duplicateInWorkspaceCount, 1);
    assert.equal(summary.importedCount, 1250);
    assert.deepEqual(createManyBatches, [500, 500, 250]);
  });

  it('paginates and scopes leads strictly to workspaceId', async () => {
    let capturedWhere: Record<string, unknown> | undefined;
    let capturedSkip: number | undefined;
    let capturedTake: number | undefined;

    const mockPrisma = {
      client: {
        lead: {
          count: async (args: { where: Record<string, unknown> }) => {
            capturedWhere = args.where;
            return 53;
          },
          findMany: async (args: { skip: number; take: number }) => {
            capturedSkip = args.skip;
            capturedTake = args.take;
            return [];
          },
        },
      },
    } as unknown as PrismaService;

    const service = new LeadService(mockPrisma);
    const result = await service.listLeads('ws-tenant-1', {
      page: 2,
      pageSize: 25,
      status: 'NEW',
      search: 'acme',
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });

    assert.equal(capturedWhere?.workspaceId, 'ws-tenant-1');
    assert.equal(capturedWhere?.status, 'NEW');
    assert.equal(capturedSkip, 25);
    assert.equal(capturedTake, 25);
    assert.equal(result.meta.totalItems, 53);
    assert.equal(result.meta.totalPages, 3);
  });
});

describe('Workspace RBAC and membership guards', () => {
  it('blocks VIEWER from lead write routes and allows MEMBER', () => {
    const reflector = {
      getAllAndOverride: () => ['OWNER', 'ADMIN', 'MEMBER'],
    } as unknown as Reflector;

    const guard = new WorkspaceRolesGuard(reflector);

    const makeContext = (role: WorkspaceMembershipContext['role']) =>
      ({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({
            workspaceMembership: createActor(role),
          }),
        }),
      }) as unknown as ExecutionContext;

    assert.equal(guard.canActivate(makeContext('MEMBER')), true);
    assert.throws(() => guard.canActivate(makeContext('VIEWER')), ForbiddenException);
  });

  it('rejects non-members in WorkspaceMemberGuard', async () => {
    const mockPrisma = {
      client: {
        workspaceMember: {
          findUnique: async () => null,
        },
      },
    } as unknown as PrismaService;

    const guard = new WorkspaceMemberGuard(mockPrisma);
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({
          authUser: { id: 'user-1' },
          params: { workspaceId: 'ws-other' },
          headers: {},
        }),
      }),
    } as unknown as ExecutionContext;

    await assert.rejects(() => guard.canActivate(ctx), ForbiddenException);
  });
});
