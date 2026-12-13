import { resolve } from 'node:path';
import { config as loadDotEnv } from 'dotenv';

import { createPrismaClient } from '../src/index.js';

loadDotEnv({ path: resolve(process.cwd(), '../../.env') });

function getLocalDevelopmentDatabaseUrl(): string {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Database seeding is restricted to NODE_ENV=development.');
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL must be set before seeding.');
  }

  const url = new URL(connectionString);
  if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
    throw new Error('The development seed may only connect to a localhost database.');
  }

  return connectionString;
}

async function seed(): Promise<void> {
  const prisma = createPrismaClient(getLocalDevelopmentDatabaseUrl());

  try {
    const user = await prisma.user.upsert({
      where: { email: 'admin@coldreach.local' },
      update: {},
      create: {
        email: 'admin@coldreach.local',
        name: 'ColdReach Development Admin',
      },
    });

    const workspace = await prisma.workspace.upsert({
      where: { slug: 'coldreach-development' },
      update: {},
      create: {
        name: 'ColdReach Development',
        slug: 'coldreach-development',
      },
    });

    const member = await prisma.workspaceMember.upsert({
      where: {
        workspaceId_userId: {
          workspaceId: workspace.id,
          userId: user.id,
        },
      },
      update: { role: 'OWNER' },
      create: {
        workspaceId: workspace.id,
        userId: user.id,
        role: 'OWNER',
      },
    });

    const lead = await prisma.lead.upsert({
      where: {
        workspaceId_email: {
          workspaceId: workspace.id,
          email: 'alex@example.test',
        },
      },
      update: {},
      create: {
        workspaceId: workspace.id,
        email: 'alex@example.test',
        firstName: 'Alex',
        lastName: 'Example',
        companyName: 'Example Co',
        status: 'NEW',
      },
    });

    const leadList = await prisma.leadList.upsert({
      where: {
        workspaceId_name: {
          workspaceId: workspace.id,
          name: 'Development Leads',
        },
      },
      update: {},
      create: {
        workspaceId: workspace.id,
        name: 'Development Leads',
        description: 'Synthetic records for local development.',
      },
    });

    await prisma.leadListMember.upsert({
      where: {
        workspaceId_leadListId_leadId: {
          workspaceId: workspace.id,
          leadListId: leadList.id,
          leadId: lead.id,
        },
      },
      update: {},
      create: {
        workspaceId: workspace.id,
        leadListId: leadList.id,
        leadId: lead.id,
      },
    });

    console.info('Development seed completed for the local ColdReach workspace.');
    console.info(`Development owner membership: ${member.id}`);
  } finally {
    await prisma.$disconnect();
  }
}

await seed();
