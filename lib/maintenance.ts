import { MaintenanceStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import type { NextApiResponse } from 'next';
import { prisma } from './prisma';

export const maintenanceStatus = z.enum(MaintenanceStatus);
export const maintenanceInput = z.object({
  vehicleId: z.string().min(1).max(200),
  service: z.string().trim().min(1).max(200),
  technician: z.string().trim().min(1).max(150),
  date: z.iso.date().transform((date) => new Date(date)),
  cost: z.number().nonnegative(),
  status: maintenanceStatus.default('SCHEDULED'),
});

class MaintenanceConflict extends Error {}

async function startService(tx: Prisma.TransactionClient, vehicleId: string) {
  const { count } = await tx.vehicle.updateMany({
    where: { id: vehicleId, isArchived: false, status: 'AVAILABLE' },
    data: { status: 'IN_SHOP' },
  });
  if (!count) throw new MaintenanceConflict('Only an available vehicle can start service.');
}

export function createMaintenance(input: z.output<typeof maintenanceInput>) {
  return prisma.$transaction(async (tx) => {
    const vehicle = await tx.vehicle.findFirst({
      where: { id: input.vehicleId, isArchived: false },
      select: { id: true },
    });
    if (!vehicle) throw new MaintenanceConflict('Select a vehicle that is still in the fleet.');
    if (input.status === 'IN_PROGRESS') await startService(tx, input.vehicleId);
    return tx.maintenanceLog.create({ data: input });
  });
}

export function changeMaintenance(id: string, status: MaintenanceStatus) {
  return prisma.$transaction(
    async (tx) => {
      const log = await tx.maintenanceLog.findUnique({ where: { id } });
      if (!log) return null;
      if (log.status === status) return log;
      if (log.status === 'COMPLETED' || status === 'SCHEDULED') {
        throw new MaintenanceConflict('This maintenance record cannot move to that status.');
      }
      const { count } = await tx.maintenanceLog.updateMany({
        where: { id, status: log.status },
        data: { status },
      });
      if (!count)
        throw new MaintenanceConflict('The maintenance record changed. Refresh and try again.');
      if (status === 'IN_PROGRESS') await startService(tx, log.vehicleId);
      if (log.status === 'IN_PROGRESS' && status === 'COMPLETED') {
        // An older record may share a vehicle with another open service. Release it only after both finish.
        await tx.vehicle.updateMany({
          where: {
            id: log.vehicleId,
            isArchived: false,
            status: 'IN_SHOP',
            maintenance: { none: { status: 'IN_PROGRESS' } },
          },
          data: { status: 'AVAILABLE', lastService: new Date() },
        });
      }
      return log;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
}

export function sendMaintenanceError(res: NextApiResponse, error: unknown) {
  if (error instanceof MaintenanceConflict) return res.status(409).json({ message: error.message });
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
    return res
      .status(409)
      .json({ message: 'Vehicle availability changed. Refresh and try again.' });
  }
  console.error('Maintenance request failed:', error);
  return res.status(500).json({ message: 'Could not process maintenance' });
}
