import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextApiRequest, NextApiResponse } from 'next';
import { generateToken, requireAuth, verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import logout from '@/pages/api/auth/logout';

vi.mock('@/lib/prisma', () => ({
  prisma: { user: { findFirst: vi.fn() } },
}));

const user = { id: 'user-1', name: 'Sam', email: 'sam@example.com', role: 'DISPATCHER' } as const;

function response() {
  return {
    setHeader: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
    end: vi.fn(),
  } as unknown as NextApiResponse;
}

beforeEach(() => {
  vi.stubEnv('JWT_SECRET', 'a-test-signing-key-that-is-over-32-bytes');
  vi.mocked(prisma.user.findFirst).mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe('browser sessions', () => {
  it('requires a configured signing key', () => {
    vi.stubEnv('JWT_SECRET', '');
    expect(() => generateToken(user.id, 60, 0)).toThrow('Configure JWT_SECRET');
  });

  it('accepts a signed session and rejects expired or invalid values', () => {
    expect(verifyToken(generateToken(user.id, 60, 0))).toEqual({ id: user.id, sessionVersion: 0 });
    expect(verifyToken(generateToken(user.id, -10, 0))).toBeNull();
    expect(verifyToken('invalid')).toBeNull();
  });

  it('does not query the database for signed-out browsers', async () => {
    const res = response();
    const handler = vi.fn();
    await requireAuth(handler)({ cookies: {} } as NextApiRequest, res);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
    expect(handler).not.toHaveBeenCalled();
  });

  it('passes the current database role to the route and excludes archived accounts', async () => {
    vi.mocked(prisma.user.findFirst)
      .mockResolvedValueOnce(user as Awaited<ReturnType<typeof prisma.user.findFirst>>)
      .mockResolvedValueOnce(null);
    const req = { cookies: { token: generateToken(user.id, 60, 0) } } as unknown as NextApiRequest;
    const res = response();
    const handler = vi.fn();

    await requireAuth(handler)(req, res);
    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: { id: user.id, isArchived: false, sessionVersion: 0 },
      select: { id: true, name: true, email: true, role: true },
    });
    expect(handler).toHaveBeenCalledWith(req, res, user);

    await requireAuth(handler)(req, res);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('expires the same HTTP-only cookie on logout', () => {
    const res = response();
    logout(
      { method: 'POST', headers: { 'content-type': 'application/json' } } as NextApiRequest,
      res
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      'Set-Cookie',
      expect.stringContaining('token=; HttpOnly; Path=/; Max-Age=0; SameSite=Strict')
    );
    expect(res.status).toHaveBeenCalledWith(204);
  });
});
