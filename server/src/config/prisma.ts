import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalForPrisma = globalThis as unknown as { handshakePrisma?: PrismaClient };

export const prisma =
  globalForPrisma.handshakePrisma ??
  new PrismaClient({
    log: env.isProduction ? ['warn', 'error'] : ['error'],
  });

if (!env.isProduction) {
  globalForPrisma.handshakePrisma = prisma;
}

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
}
