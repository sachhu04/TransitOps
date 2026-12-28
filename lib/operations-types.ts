import type { ActivityLog, Driver, ShiftNote } from '@prisma/client';

export type DashboardMetrics = Record<
  | 'activeVehicles'
  | 'availableVehicles'
  | 'maintenanceVehicles'
  | 'activeTrips'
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

export type ShiftNoteRecord = Omit<ShiftNote, 'createdAt'> & { createdAt: string };
export type ActivityRecord = Omit<ActivityLog, 'createdAt'> & { createdAt: string };
export type DriverRecord = Omit<Driver, 'licenseExpiry' | 'createdAt' | 'updatedAt'> & {
  licenseExpiry: string;
  createdAt: string;
  updatedAt: string;
  licenseCategory?: string;
};
