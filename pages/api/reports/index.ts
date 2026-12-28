import { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '../../../lib/prisma';
import { requireAuth } from '../../../lib/auth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  return requireAuth(async (req, res, user) => {
    if (!['FLEET_MANAGER', 'FINANCIAL_ANALYST', 'ADMIN'].includes(user.role)) {
      return res.status(403).json({ message: 'Forbidden: Insufficient permissions' });
    }
    try {
      const vehicles = await prisma.vehicle.findMany({
        include: {
          fuelLogs: true,
          maintenance: true,
          trips: {
            where: { status: 'COMPLETED' },
          },
        },
      });

      const reports = vehicles.map((vehicle) => {
        const totalDistance = vehicle.trips.reduce((acc, trip) => acc + trip.distance, 0);
        const totalFuelLiters = vehicle.fuelLogs.reduce((acc, log) => acc + log.liters, 0);
        const fuelEfficiency = totalFuelLiters > 0 ? totalDistance / totalFuelLiters : 0;

        const fuelCost = vehicle.fuelLogs.reduce((acc, log) => acc + log.cost, 0);
        const maintenanceCost = vehicle.maintenance.reduce((acc, log) => acc + log.cost, 0);
        const operationalCost = fuelCost + maintenanceCost;

        const revenue = vehicle.trips.reduce((total, trip) => total + trip.revenue, 0);
        const roi =
          vehicle.acquisitionCost > 0
            ? ((revenue - operationalCost) / vehicle.acquisitionCost) * 100
            : null;

        return {
          id: vehicle.id,
          registration: vehicle.registration,
          totalDistance,
          totalFuelLiters,
          fuelEfficiency,
          fuelCost,
          maintenanceCost,
          operationalCost,
          revenue,
          roi,
        };
      });

      res.status(200).json(reports);
    } catch (error) {
      console.error('Reports error:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  })(req, res);
}
