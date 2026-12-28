import { prisma } from '../../../lib/prisma';
import { requireAuth } from '../../../lib/auth';
import { dispatchSchema, dispatchTrip } from '../../../lib/trips/service';
import { sendTripError } from '../../../lib/trips/http';

export default requireAuth(async (req, res, user) => {
  try {
    if (req.method === 'GET') {
      if (req.query.purpose === 'expense' && ['FINANCIAL_ANALYST', 'ADMIN'].includes(user.role)) {
        const trips = await prisma.trip.findMany({
          select: { id: true, source: true, destination: true },
          orderBy: { createdAt: 'desc' },
        });
        return res.status(200).json(trips);
      }
      if (!['DISPATCHER', 'SAFETY_OFFICER', 'FLEET_MANAGER', 'ADMIN'].includes(user.role)) {
        return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
      }
      if (req.query.purpose === 'dashboard') {
        const select = {
          id: true,
          source: true,
          destination: true,
          status: true,
          updatedAt: true,
          vehicle: { select: { registration: true } },
          driver: { select: { name: true } },
        } as const;
        const orderBy = [{ updatedAt: 'desc' }, { id: 'asc' }] as const;
        const active = await prisma.trip.findMany({
          where: { status: { in: ['DISPATCHED', 'ASSIGNED', 'DRAFT'] } },
          select,
          orderBy: [...orderBy],
          take: 5,
        });
        const recent =
          active.length < 5
            ? await prisma.trip.findMany({
                where: { status: { in: ['COMPLETED', 'CANCELLED'] } },
                select,
                orderBy: [...orderBy],
                take: 5 - active.length,
              })
            : [];
        return res.status(200).json([...active, ...recent]);
      }
      const trips = await prisma.trip.findMany({
        include: { vehicle: true, driver: true },
        orderBy: { createdAt: 'desc' },
      });
      return res.status(200).json(trips);
    }
    if (req.method === 'POST') {
      if (!['DISPATCHER', 'ADMIN'].includes(user.role)) {
        return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
      }
      const parsed = dispatchSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.issues[0].message });
      }
      const trip = await dispatchTrip(parsed.data, user);
      return res.status(201).json(trip);
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ message: 'Method Not Allowed' });
  } catch (error) {
    return sendTripError(res, error);
  }
});
