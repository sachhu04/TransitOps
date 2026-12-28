import type { ActivityLog, Driver, ShiftNote, TripStatus } from '@prisma/client';

export type DashboardMetrics = Record<
  | 'activeVehicles'
  | 'availableVehicles'
  | 'maintenanceVehicles'
  | 'activeTrips'
  | 'pendingTrips'
  | 'totalVehicles'
  | 'fleetUtilization'
  | 'fuelEfficiency'
  | 'operationalCost'
  | 'totalDrivers'
  | 'availableDrivers'
  | 'driversOnDuty'
  | 'offDutyDrivers'
  | 'suspendedDrivers',
  number
>;

export type DashboardSnapshot = DashboardMetrics & { vehicleTypes: string[] };

export type TripSummary = {
  id: string;
  source: string;
  destination: string;
  status: TripStatus;
  updatedAt: string;
  vehicle: { registration: string };
  driver: { name: string };
};

export type ShiftNoteRecord = Omit<ShiftNote, 'createdAt'> & { createdAt: string };
export type ActivityRecord = Omit<ActivityLog, 'createdAt'> & { createdAt: string };
export type DriverRecord = Omit<Driver, 'licenseExpiry' | 'createdAt' | 'updatedAt'> & {
  licenseExpiry: string;
  createdAt: string;
  updatedAt: string;
  licenseCategory?: string;
};
