import { allowAccountAttempt } from '@/lib/account-rate-limit';
import type { NextApiRequest, NextApiResponse } from 'next';
import { Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { generateToken, setSessionCookie } from '../../../lib/auth';
import { prisma } from '../../../lib/prisma';

const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(1024),
  role: z.enum(Role),
  rememberMe: z.boolean().optional(),
});
const SECONDS_PER_DAY = 86_400;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    return res.status(415).json({ message: 'Send login details as JSON' });
  }

  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Enter a valid email, password, and role' });
  }

  try {
    const { email, password, role, rememberMe } = parsed.data;
    if (!(await allowAccountAttempt(email, 'LOGIN'))) {
      return res
        .status(429)
        .json({ message: 'Too many sign-in attempts. Try again in 15 minutes.' });
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user?.password || user.isArchived || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    if (user.role !== role) {
      return res.status(403).json({ message: 'Selected role does not match your assigned role' });
    }

    const maxAge = (rememberMe ? 30 : 1) * SECONDS_PER_DAY;
    setSessionCookie(res, generateToken(user.id, maxAge, user.sessionVersion), maxAge);
    return res.status(200).json({ user: { id: user.id, name: user.name, email, role: user.role } });
  } catch (error) {
    console.error('Login failed:', error);
    return res.status(500).json({ message: 'Could not sign in. Try again later.' });
  }
}
