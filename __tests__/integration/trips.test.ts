// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '@/lib/auth';
import type { NextApiRequest, NextApiResponse } from 'next';

const databaseUrl = process.env.TRANSITOPS_TEST_DATABASE_URL;
if (databaseUrl && !['localhost', '127.0.0.1', '[::1]'].includes(new URL(databaseUrl).hostname)) {
  throw new Error('Trip integration tests require a disposable local PostgreSQL database');
}

const db = databaseUrl ? new PrismaClient({ datasourceUrl: databaseUrl }) : undefined;
vi.mock('@/lib/prisma', () => ({ prisma: db }));

describe.skipIf(!db)('trip transactions in PostgreSQL', () => {
  const tag = randomUUID();
  const user: SessionUser = {
    id: tag,
    email: 'test@example.com',
    name: 'Integration test',
    role: 'DISPATCHER',
  };
  let vehicleId: string;
  let driverId: string;
  let offDutyId: string;
  let service: typeof import('@/lib/trips/service');

  beforeAll(async () => {
    service = await import('@/lib/trips/service');
    const [vehicle, driver, offDuty] = await Promise.all([
      db!.vehicle.create({
        data: {
          registration: tag,
          make: 'Test',
          model: 'Van',
          year: 2024,
          type: 'Van',
          mileage: 1000,
          healthScore: 100,
          capacity: 500,
        },
      }),
      db!.driver.create({
        data: {
          name: 'Test driver',
          licenseNumber: tag,
          licenseExpiry: new Date('2099-01-01'),
          safetyScore: 100,
          experienceYears: 5,
        },
      }),
      db!.driver.create({
        data: {
          name: 'Off duty driver',
          licenseNumber: `${tag}-off`,
          licenseExpiry: new Date('2099-01-01'),
          safetyScore: 100,
          experienceYears: 5,
          status: 'OFF_DUTY',
        },
      }),
    ]);
    vehicleId = vehicle.id;
    driverId = driver.id;
    offDutyId = offDuty.id;
  });

  afterAll(async () => {
    await db!.activityLog.deleteMany({ where: { userId: tag } });
    await db!.vehicle.deleteMany({ where: { registration: tag } });
    await db!.driver.deleteMany({ where: { licenseNumber: { in: [tag, `${tag}-off`] } } });
    await db!.$disconnect();
  });

  const tripInput = () => ({
    source: 'Pune',
    destination: 'Mumbai',
    cargo: 'Test cargo',
    vehicleId,
    driverId,
    distance: 120,
    weight: 100,
    scheduledDeparture: new Date('2099-02-01T08:00:00Z'),
    estimatedArrival: new Date('2099-02-01T10:00:00Z'),
  });

  it('releases the vehicle reservation when the driver cannot be assigned', async () => {
    await expect(
      service.dispatchTrip({ ...tripInput(), driverId: offDutyId }, user)
    ).rejects.toMatchObject({ status: 409 });
    expect(await db!.vehicle.findUnique({ where: { id: vehicleId } })).toMatchObject({
      status: 'AVAILABLE',
    });
    expect(await db!.trip.count({ where: { vehicleId } })).toBe(0);
  });

  it('commits one dispatch and increments mileage and driver count once under concurrent requests', async () => {
    const results = await Promise.allSettled([
      service.dispatchTrip(tripInput(), user),
      service.dispatchTrip(tripInput(), user),
    ]);
    const trips = results.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value] : []
    );
    expect(trips).toHaveLength(1);
    expect(await db!.trip.count({ where: { vehicleId } })).toBe(1);

    const tripId = trips[0].id;
    const completions = await Promise.allSettled([
      service.changeTripStatus(tripId, 'COMPLETED', user),
      service.changeTripStatus(tripId, 'COMPLETED', user),
    ]);
    expect(completions.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    await expect(service.changeTripStatus(tripId, 'CANCELLED', user)).rejects.toMatchObject({
      status: 409,
    });
    expect(await db!.vehicle.findUnique({ where: { id: vehicleId } })).toMatchObject({
      status: 'AVAILABLE',
      mileage: 1120,
    });
    expect(await db!.driver.findUnique({ where: { id: driverId } })).toMatchObject({
      status: 'AVAILABLE',
      tripsCompleted: 1,
    });
    expect(await db!.activityLog.count({ where: { userId: tag } })).toBe(2);
  });
  it('prevents a trip from reserving a vehicle in active maintenance', async () => {
    const { createMaintenance, changeMaintenance } = await import('@/lib/maintenance');
    const record = await createMaintenance({
      vehicleId,
      date: new Date(),
      cost: 150,
      technician: 'Test mechanic',
      service: 'Inspection',
      status: 'IN_PROGRESS',
    });
    await expect(service.dispatchTrip(tripInput(), user)).rejects.toMatchObject({ status: 409 });
    await changeMaintenance(record.id, 'COMPLETED');
    expect(await db!.vehicle.findUnique({ where: { id: vehicleId } })).toMatchObject({
      status: 'AVAILABLE',
    });
  });
  it('keeps an expired license ineligible for dispatch after a reminder action', async () => {
    const { generateToken } = await import('@/lib/auth');
    const { default: resolveNotification } = await import('@/pages/api/notifications/resolve');
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() };
    const licenseExpiry = new Date('2020-01-01');
    await db!.driver.update({ where: { id: driverId }, data: { licenseExpiry } });
    const admin = await db!.user.create({
      data: { name: 'Integration admin', email: `${tag}@example.invalid`, role: 'ADMIN' },
    });
    vi.stubEnv('JWT_SECRET', 'local-integration-test-session-signing-key');
    try {
      await resolveNotification(
        {
          method: 'POST',
          headers: {},
          cookies: { token: generateToken(admin.id, 60, admin.sessionVersion) },
          body: { notificationId: `driver-${driverId}` },
        } as unknown as NextApiRequest,
        response as unknown as NextApiResponse
      );
      expect(response.status).toHaveBeenCalledWith(400);
      expect(await db!.driver.findUnique({ where: { id: driverId } })).toMatchObject({
        licenseExpiry,
      });
      await expect(service.dispatchTrip(tripInput(), user)).rejects.toMatchObject({ status: 409 });
    } finally {
      vi.unstubAllEnvs();
      await db!.user.delete({ where: { id: admin.id } });
    }
  });
});
