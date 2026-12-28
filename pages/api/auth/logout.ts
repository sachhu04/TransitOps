import type { NextApiRequest, NextApiResponse } from 'next';
import { setSessionCookie } from '../../../lib/auth';

export default function logout(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    return res.status(415).json({ message: 'Expected application/json' });
  }
  setSessionCookie(res, '', 0);
  return res.status(204).end();
}
