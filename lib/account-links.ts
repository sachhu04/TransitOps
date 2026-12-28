import { createHash } from 'node:crypto';
import { z } from 'zod';

export const accountPasswordSchema = z
  .string()
  .min(12, 'Use at least 12 characters')
  .refine((password) => new TextEncoder().encode(password).length <= 72, {
    message: 'Password is too long. Use at most 72 UTF-8 bytes.',
  });

export const accountLinkSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, 'Invalid account link'),
  password: accountPasswordSchema,
});

export function hashLinkToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function accountLink(path: '/setup-account' | '/reset-password', token: string) {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!configured && process.env.NODE_ENV === 'production') {
    throw new Error('Configure NEXT_PUBLIC_APP_URL for account emails');
  }
  const origin = new URL(configured ?? 'http://localhost:3000');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname);
  if (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && local)) {
    throw new Error('Account emails require an HTTPS application URL');
  }
  const link = new URL(path, origin.origin);
  link.searchParams.set('token', token);
  return link.href;
}

export function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
