import { requireAuth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export default requireAuth(async (req, res, user) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  if (!['ADMIN', 'FLEET_MANAGER', 'FINANCIAL_ANALYST'].includes(user.role)) {
    return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
  }

  const period = req.query.period;
  if (period !== 'week' && period !== 'months') {
    return res.status(400).json({ message: 'Choose a valid reporting period' });
  }

  const now = new Date();
  const daily = period === 'week';
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const day = now.getUTCDate();
  const start = daily ? Date.UTC(year, month, day - 6) : Date.UTC(year, month - 5, 1);
  const range = { gte: new Date(start), lte: now };
  const keyFor = (date: Date) => date.toISOString().slice(0, daily ? 10 : 7);
  const labels = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    month: 'short',
    ...(daily ? { day: 'numeric' } : { year: 'numeric' }),
  });
  const buckets = new Map(
    Array.from({ length: daily ? 7 : 6 }, (_, index) => {
      const date = new Date(
        daily ? Date.UTC(year, month, day - 6 + index) : Date.UTC(year, month - 5 + index, 1)
      );
      return [keyFor(date), { name: labels.format(date), revenue: 0, cost: 0 }];
    })
  );

  try {
    const [trips, fuel, maintenance, expenses] = await Promise.all([
      prisma.trip.findMany({
        where: { status: 'COMPLETED', actualArrival: range },
        select: { actualArrival: true, revenue: true },
      }),
      prisma.fuelLog.findMany({ where: { date: range }, select: { date: true, cost: true } }),
      prisma.maintenanceLog.findMany({
        where: { status: 'COMPLETED', date: range },
        select: { date: true, cost: true },
      }),
      prisma.expense.findMany({
        where: { date: range, type: { notIn: ['FUEL', 'MAINTENANCE'] } },
        select: { date: true, amount: true },
      }),
    ]);
    for (const trip of trips) {
      const bucket = trip.actualArrival && buckets.get(keyFor(trip.actualArrival));
      if (bucket) bucket.revenue += trip.revenue;
    }
    // Fuel and maintenance have their own logs, so the trend excludes matching expense categories.
    for (const item of [...fuel, ...maintenance, ...expenses]) {
      const bucket = buckets.get(keyFor(item.date));
      if (bucket) bucket.cost += 'cost' in item ? item.cost : item.amount;
    }
    return res.status(200).json({
      points: [...buckets.values()],
      hasRecords: trips.length + fuel.length + maintenance.length + expenses.length > 0,
    });
  } catch (error) {
    console.error('Financial trend could not be loaded:', error);
    return res.status(500).json({ message: 'Could not load financial activity' });
  }
});
