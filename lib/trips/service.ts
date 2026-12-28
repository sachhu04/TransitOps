import { Prisma, type TripStatus } from '@prisma/client';
import { z } from 'zod';
import type { SessionUser } from '../auth';
import { prisma } from '../prisma';

const text = z.string().trim().min(1).max(200);
export const dispatchSchema = z
  .object({
    source: text,
    destination: text,
    vehicleId: text,
    driverId: text,
    cargo: text,
    distance: z.number().positive(),
    weight: z.number().positive(),
    scheduledDeparture: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
    estimatedArrival: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  })
  .refine((trip) => trip.estimatedArrival > trip.scheduledDeparture, {
    path: ['estimatedArrival'],
    message: 'Estimated arrival must be after departure',
  });

export const tripStatusSchema = z.object({
  status: z.enum(['DISPATCHED', 'COMPLETED', 'CANCELLED']),
});
type Dispatch = z.output<typeof dispatchSchema>;
type NextStatus = z.output<typeof tripStatusSchema>['status'];
const allowedFrom: Record<NextStatus, TripStatus[]> = {
  DISPATCHED: ['DRAFT', 'ASSIGNED'],
  COMPLETED: ['DISPATCHED'],
  CANCELLED: ['DRAFT', 'ASSIGNED', 'DISPATCHED'],
};

export class TripError extends Error {
  constructor(
    public readonly status: 404 | 409,
    message: string
  ) {
    super(message);
  }
}

async function reserveResources(
  tx: Prisma.TransactionClient,
  trip: Pick<Dispatch, 'vehicleId' | 'driverId' | 'weight'>,
  now: Date
) {
  // A conditional write allows only the request that still sees an available resource to claim it.
  const vehicle = await tx.vehicle.updateMany({
    where: {
      id: trip.vehicleId,
      status: 'AVAILABLE',
      isArchived: false,
      capacity: { gte: trip.weight },
    },
    data: { status: 'ON_TRIP' },
  });
  if (!vehicle.count) {
    throw new TripError(409, 'Choose an available vehicle with enough cargo capacity.');
  }
  const driver = await tx.driver.updateMany({
    where: {
      id: trip.driverId,
      status: 'AVAILABLE',
      isArchived: false,
      licenseExpiry: { gt: now },
    },
    data: { status: 'ON_TRIP' },
  });
  if (!driver.count) {
    throw new TripError(409, 'Choose an available driver with a valid license.');
  }
}

function auditTrip(
  tx: Prisma.TransactionClient,
  user: SessionUser,
  action: string,
  details: string
) {
  return tx.activityLog.create({
    data: { userId: user.id, userName: user.name, action, entity: 'Trip', details },
  });
}

export function dispatchTrip(input: Dispatch, user: SessionUser) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    await reserveResources(tx, input, now);
    const trip = await tx.trip.create({
      data: { ...input, status: 'DISPATCHED', actualDeparture: now },
    });
    await auditTrip(tx, user, 'CREATED_TRIP', `Trip from ${trip.source} to ${trip.destination}`);
    return trip;
  });
}

export function changeTripStatus(id: string, status: NextStatus, user: SessionUser) {
  return prisma.$transaction(
    async (tx) => {
      const trip = await tx.trip.findUnique({ where: { id } });
      if (!trip) throw new TripError(404, 'Trip not found');
      if (!allowedFrom[status].includes(trip.status)) {
        throw new TripError(409, 'The trip cannot move to that status. Refresh the trip list.');
      }

      const now = new Date();
      const { count } = await tx.trip.updateMany({
        where: { id, status: trip.status },
        data: {
          status,
          ...(status === 'DISPATCHED' && { actualDeparture: now }),
          ...(status === 'COMPLETED' && { actualArrival: now }),
        },
      });
      if (!count) throw new TripError(409, 'The trip was updated. Refresh the trip list.');

      if (status === 'DISPATCHED') {
        await reserveResources(tx, trip, now);
      } else if (trip.status === 'DISPATCHED') {
        const complete = status === 'COMPLETED';
        const vehicle = await tx.vehicle.updateMany({
          where: { id: trip.vehicleId, status: 'ON_TRIP' },
          data: { status: 'AVAILABLE', ...(complete && { mileage: { increment: trip.distance } }) },
        });
        const driver = await tx.driver.updateMany({
          where: { id: trip.driverId, status: 'ON_TRIP' },
          data: { status: 'AVAILABLE', ...(complete && { tripsCompleted: { increment: 1 } }) },
        });
        if (!vehicle.count || !driver.count) {
          throw new TripError(409, 'Vehicle or driver status has changed. Review the assignment.');
        }
      }

      await auditTrip(tx, user, `${status}_TRIP`, `Trip ${id} ${status.toLowerCase()}`);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
}
