import { fuelInput } from '@/lib/finance-input';
import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '../../../lib/prisma';
import { requireAuth } from '../../../lib/auth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  return requireAuth(async (req, res, user) => {
    if (req.method === 'GET') {
      if (!['FINANCIAL_ANALYST', 'ADMIN'].includes(user.role)) {
        return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
      }
      try {
        const logs = await prisma.fuelLog.findMany({
          include: { vehicle: true },
          orderBy: { createdAt: 'desc' },
        });
        return res.status(200).json(logs);
      } catch (error) {
        console.error('Fuel records could not be loaded:', error);
        return res.status(500).json({ message: 'Internal server error' });
      }
    } else if (req.method === 'POST') {
      if (!['FINANCIAL_ANALYST', 'ADMIN'].includes(user.role)) {
        return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
      }
      try {
        const parsed = fuelInput.safeParse(req.body);
        if (!parsed.success)
          return res.status(400).json({ message: parsed.error.issues[0].message });
        const data = parsed.data;

        const vehicle = await prisma.vehicle.findUnique({ where: { id: data.vehicleId } });
        if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });

        const newLog = await prisma.fuelLog.create({ data });

        return res.status(201).json(newLog);
      } catch (error) {
        console.error('Fuel error:', error);
        return res.status(500).json({ message: 'Internal server error' });
      }
    } else {
      res.status(405).json({ message: 'Method Not Allowed' });
    }
  })(req, res);
}
