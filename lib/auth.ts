import type { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from './prisma';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

function signingKey() {
  const key = process.env.JWT_SECRET;
  if (!key || Buffer.byteLength(key) < 32) {
    throw new Error('Configure JWT_SECRET with a random secret of at least 32 bytes');
  }
  return key;
}

export function generateToken(userId: string, maxAge: number) {
  return jwt.sign({}, signingKey(), { subject: userId, expiresIn: maxAge, algorithm: 'HS256' });
}

export function verifyToken(token: string) {
  const key = signingKey();
  try {
    const payload = jwt.verify(token, key, { algorithms: ['HS256'] });
    if (typeof payload === 'object' && payload.sub && typeof payload.exp === 'number') {
      return payload.sub;
    }
  } catch {
    return null;
  }
  return null;
}

export function setSessionCookie(res: NextApiResponse, token: string, maxAge: number) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `token=${token}; HttpOnly; Path=/; Max-Age=${maxAge}; SameSite=Strict${secure}`
  );
}

export function requireAuth(
  handler: (req: NextApiRequest, res: NextApiResponse, user: SessionUser) => void | Promise<void>
) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ message: 'Sign in to continue' });
    }

    let user: SessionUser | null;
    try {
      const userId = verifyToken(token);
      user = userId
        ? await prisma.user.findFirst({
            where: { id: userId, isArchived: false },
            select: { id: true, name: true, email: true, role: true },
          })
        : null;
    } catch (error) {
      console.error('Session lookup failed:', error);
      return res.status(503).json({ message: 'Sign-in service is temporarily unavailable' });
    }

    if (!user) {
      return res.status(401).json({ message: 'Session expired. Sign in again.' });
    }
    return handler(req, res, user);
  };
}
