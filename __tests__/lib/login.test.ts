import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextApiRequest, NextApiResponse } from 'next';
import bcrypt from 'bcrypt';
import { allowAccountAttempt } from '@/lib/account-rate-limit';
import { prisma } from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import login from '@/pages/api/auth/login';

vi.mock('@/lib/account-rate-limit', () => ({ allowAccountAttempt: vi.fn() }));
vi.mock('@/lib/prisma', () => ({ prisma: { user: { findUnique: vi.fn() } } }));
vi.mock('bcrypt', () => ({ default: { compare: vi.fn() } }));

const user = {
  id: 'dispatcher-1',
  name: 'Test dispatcher',
  email: 'dispatcher@example.com',
  password: 'test-fixture',
  role: 'DISPATCHER',
  isArchived: false,
  sessionVersion: 0,
} as const;

async function submit(body: object) {
  const req = {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  } as unknown as NextApiRequest;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() };
  await login(req, res as unknown as NextApiResponse);
  return res;
}

describe('sign-in role assignment', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(allowAccountAttempt).mockResolvedValue(true);
    vi.mocked(prisma.user.findUnique).mockResolvedValue(
      user as Awaited<ReturnType<typeof prisma.user.findUnique>>
    );
    vi.mocked(bcrypt.compare).mockImplementation(async () => true);
  });

  it.each([{}, { role: 'ADMIN' }])('uses the stored role for input %j', async (extra) => {
    vi.stubEnv('JWT_SECRET', 'local-test-signing-secret-with-enough-bytes');
    try {
      const res = await submit({ email: user.email, password: 'test-password', ...extra });
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        user: expect.objectContaining({ role: 'DISPATCHER' }),
      });
      const cookie = res.setHeader.mock.calls.find(([name]) => name === 'Set-Cookie')?.[1];
      expect(verifyToken(cookie.split(';')[0].slice('token='.length))).toEqual({
        id: user.id,
        sessionVersion: 0,
      });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('reports a database failure as a temporary outage without setting a cookie', async () => {
    vi.mocked(prisma.user.findUnique).mockRejectedValue(new Error('Database unavailable'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const res = await submit({ email: user.email, password: 'test-password' });
      expect(res.status).toHaveBeenCalledWith(503);
      expect(res.setHeader).not.toHaveBeenCalledWith('Set-Cookie', expect.anything());
    } finally {
      log.mockRestore();
    }
  });
});
