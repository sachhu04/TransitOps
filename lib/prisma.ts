import { PrismaClient } from '@prisma/client';

const runtime = globalThis as typeof globalThis & { prisma?: PrismaClient };

// Reuse the connection pool when Next reloads modules during development.
export const prisma = runtime.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') runtime.prisma = prisma;
