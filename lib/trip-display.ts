import type { TripStatus } from '@prisma/client';

export const tripStatusDisplay = {
  DISPATCHED: {
    label: 'In transit',
    style: 'bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200',
  },
  ASSIGNED: {
    label: 'Assigned',
    style: 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  },
  DRAFT: { label: 'Draft', style: 'bg-muted text-muted-foreground' },
  COMPLETED: {
    label: 'Completed',
    style: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  },
  CANCELLED: { label: 'Cancelled', style: 'bg-muted text-muted-foreground' },
} satisfies Record<TripStatus, { label: string; style: string }>;
