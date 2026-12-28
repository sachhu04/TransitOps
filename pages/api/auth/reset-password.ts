import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '../../../lib/prisma';
import bcrypt from 'bcrypt';
import { sendEmail } from '../../../lib/email';
import { accountLinkSchema, escapeHtml, hashLinkToken } from '@/lib/account-links';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  try {
    const validation = accountLinkSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ message: validation.error.issues[0].message });
    }

    const { token, password } = validation.data;
    const hashedToken = hashLinkToken(token);

    const user = await prisma.user.findUnique({ where: { resetToken: hashedToken } });

    if (!user || user.isArchived) {
      return res.status(400).json({ message: 'Invalid or expired reset token' });
    }

    if (!user.tokenExpiresAt || user.tokenExpiresAt <= new Date()) {
      return res
        .status(400)
        .json({ message: 'Reset token has expired. Please request a new one.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const { count } = await prisma.user.updateMany({
      where: {
        id: user.id,
        isArchived: false,
        resetToken: hashedToken,
        tokenExpiresAt: { gt: new Date() },
      },
      data: {
        password: hashedPassword,
        resetToken: null,
        tokenExpiresAt: null,
        sessionVersion: { increment: 1 },
      },
    });

    if (!count) return res.status(400).json({ message: 'Invalid or expired reset token' });

    // Send confirmation email
    await sendEmail({
      to: user.email,
      subject: 'TransitOps Password Reset Successfully',
      html: `
        <h1>Password Reset Complete</h1>
        <p>Hi ${escapeHtml(user.name)},</p>
        <p>Your password has been successfully reset.</p>
        <p>If you did not perform this action, please contact your administrator immediately.</p>
      `,
    });

    return res.status(200).json({ message: 'Password reset successfully. You can now log in.' });
  } catch (error) {
    console.error('Password reset error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}
