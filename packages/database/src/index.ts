import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../generated/client/client.js';

export { Prisma } from '../generated/client/client.js';
export type { PrismaClient } from '../generated/client/client.js';

export function createPrismaClient(connectionString: string): PrismaClient {
  if (!connectionString) {
    throw new Error('A PostgreSQL connection string is required to create PrismaClient.');
  }

  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}
