import { PrismaClient } from '@prisma/client';

/**
 * Shared Prisma client.
 *
 * In serverless / hot-reload contexts a single instance is reused to avoid
 * exhausting the connection pool. Tenant scoping is NOT done here — every query
 * must be scoped by the owning project/user at the service layer
 * (docs/adr/0003-multi-tenancy-shared-db.md).
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export * from '@prisma/client';
