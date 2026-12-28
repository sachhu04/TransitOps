import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { accountPasswordSchema } from '../lib/account-links';

const prisma = new PrismaClient();

async function main() {
  const email = z.email().parse(process.env.TRANSITOPS_ADMIN_EMAIL);
  const password = accountPasswordSchema.parse(process.env.TRANSITOPS_ADMIN_PASSWORD);
  const existing = await prisma.user.findUnique({ where: { email }, select: { role: true } });
  if (existing) {
    if (existing.role !== 'ADMIN') throw new Error('This email belongs to a non-admin account');
    console.log('The admin account already exists.');
    return;
  }
  await prisma.user.create({
    data: {
      email,
      name: 'TransitOps Admin',
      role: 'ADMIN',
      password: await bcrypt.hash(password, 10),
    },
  });
  console.log('Admin account created.');
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Could not create admin');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
