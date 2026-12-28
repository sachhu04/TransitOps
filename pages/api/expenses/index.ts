import { prisma } from '../../../lib/prisma';
import { requireAuth } from '../../../lib/auth';
import { expenseInput } from '../../../lib/finance-input';

export default requireAuth(async (req, res, user) => {
  if (!['FINANCIAL_ANALYST', 'ADMIN'].includes(user.role)) {
    return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
  }

  try {
    if (req.method === 'GET') {
      const expenses = await prisma.expense.findMany({
        include: { vehicle: true, trip: true },
        orderBy: { createdAt: 'desc' },
      });
      return res.status(200).json(expenses);
    }
    if (req.method === 'POST') {
      const parsed = expenseInput.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
      const data = parsed.data;

      if (data.tripId) {
        const trip = await prisma.trip.findUnique({
          where: { id: data.tripId },
          select: { vehicleId: true },
        });
        if (!trip) return res.status(404).json({ message: 'Trip not found' });
        if (data.vehicleId && trip.vehicleId !== data.vehicleId) {
          return res.status(400).json({ message: 'Choose the vehicle assigned to that trip' });
        }
        data.vehicleId = trip.vehicleId;
      } else if (data.vehicleId) {
        const vehicle = await prisma.vehicle.findUnique({
          where: { id: data.vehicleId },
          select: { id: true },
        });
        if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });
      }
      return res.status(201).json(await prisma.expense.create({ data }));
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ message: 'Method Not Allowed' });
  } catch (error) {
    console.error('Expense request failed:', error);
    return res.status(500).json({ message: 'Could not process the expense request' });
  }
});
