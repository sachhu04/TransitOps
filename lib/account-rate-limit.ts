import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = { LOGIN: 12, PASSWORD_RESET: 1 };

export async function allowAccountAttempt(email: string, action: keyof typeof MAX_ATTEMPTS) {
  const identifier = email.trim().toLowerCase();
  const cutoff = new Date(Date.now() - WINDOW_MS);
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const scope = { identifier, action };
          await tx.rateLimit.deleteMany({ where: { ...scope, createdAt: { lt: cutoff } } });
          const count = await tx.rateLimit.count({ where: scope });
          if (count >= MAX_ATTEMPTS[action]) return false;
          await tx.rateLimit.create({ data: scope });
          return true;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );
    } catch (error) {
      // A concurrent insert can invalidate the count. Retry from a fresh snapshot.
      if (!(
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034' &&
        attempt < 2
      )) {
        throw error;
      }
    }
  }
}
