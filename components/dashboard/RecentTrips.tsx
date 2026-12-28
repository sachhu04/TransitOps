import Link from 'next/link';
import useSWR from 'swr';
import { ArrowRight, Truck } from 'lucide-react';
import { fetchJson } from '@/lib/api-client';
import type { TripSummary } from '@/lib/operations-types';
import { cn } from '@/lib/utils';
import { tripStatusDisplay } from '@/lib/trip-display';
import { buttonVariants } from '@/components/ui/button';
import { RequestError } from '@/components/ui/request-error';
import { formatTimestamp } from './format';

export function RecentTrips({ canDispatch }: { canDispatch: boolean }) {
  const {
    data: trips,
    isLoading,
    error,
    mutate,
  } = useSWR<TripSummary[]>('/api/trips?purpose=dashboard', fetchJson);

  return (
    <section aria-labelledby="dashboard-trips" className="min-w-0 rounded-xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-4 sm:px-5">
        <div>
          <h2 id="dashboard-trips" className="font-semibold">
            Trips
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Open trips first, then recent history
          </p>
        </div>
        <Link
          className={buttonVariants({ size: 'sm', variant: 'outline', className: 'h-9' })}
          href="/trips#trip-board"
          scroll={false}
        >
          View trip board <ArrowRight aria-hidden="true" />
        </Link>
      </div>
      {error ? (
        <div className="p-4">
          <RequestError message="Could not load trips." retry={() => void mutate()} />
        </div>
      ) : isLoading ? (
        <p role="status" className="p-4 text-sm text-muted-foreground">
          Loading trips…
        </p>
      ) : !trips?.length ? (
        <div className="space-y-3 p-5">
          <p className="text-sm text-muted-foreground">No trips have been recorded yet.</p>
          {canDispatch && (
            <Link
              href="/trips#dispatch"
              scroll={false}
              className={buttonVariants({ variant: 'outline' })}
            >
              Dispatch the first trip
            </Link>
          )}
        </div>
      ) : (
        <ul className="divide-y">
          {trips.map((trip) => (
            <li
              key={trip.id}
              className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5"
            >
              <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-x-1.5 text-sm font-medium [overflow-wrap:anywhere]">
                  <span>{trip.source}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="size-3 shrink-0 text-muted-foreground"
                  />
                  <span className="sr-only"> to </span>
                  <span>{trip.destination}</span>
                </p>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground [overflow-wrap:anywhere]">
                  <span className="inline-flex items-center gap-1">
                    <Truck aria-hidden="true" className="size-3 shrink-0" />
                    {trip.vehicle.registration}
                  </span>
                  <span>{trip.driver.name}</span>
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span
                  className={cn(
                    'rounded-md px-2 py-1 text-xs font-medium',
                    tripStatusDisplay[trip.status].style
                  )}
                >
                  {tripStatusDisplay[trip.status].label}
                </span>
                <time
                  className="hidden text-xs text-muted-foreground sm:block"
                  dateTime={trip.updatedAt}
                >
                  {formatTimestamp(trip.updatedAt)}
                </time>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
