import { ExpenseCategory } from '@prisma/client';
import { z } from 'zod';

const amount = z
  .union([
    z.number(),
    z
      .string()
      .trim()
      .regex(/^\d+(?:\.\d+)?$/)
      .transform(Number),
  ])
  .pipe(z.number().nonnegative());
const id = z.string().trim().min(1).max(200);
const date = z.iso.date().transform((value) => new Date(value));

export const fuelInput = z.object({
  vehicleId: id,
  date,
  liters: amount.refine((liters) => liters > 0, 'Fuel volume must be greater than zero'),
  cost: amount,
  location: z.string().trim().min(1).max(200),
});

export const expenseInput = z.object({
  vehicleId: id.optional(),
  tripId: id.optional(),
  type: z.enum(ExpenseCategory),
  amount,
  date,
  notes: z.string().trim().max(1000).optional(),
});
