import { useState } from 'react';
import { ArrowRight, Truck, UserRound } from 'lucide-react';
import type { TripSummary } from '@/lib/operations-types';
import { tripStatusDisplay } from '@/lib/trip-display';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { RequestError } from '@/components/ui/request-error';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export type BoardTrip = TripSummary & {
  cargo: string;
  scheduledDeparture: string;
  estimatedArrival: string;
};

export type TripAction = 'DISPATCHED' | 'COMPLETED' | 'CANCELLED';

const tripTime = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata',
});
const pageSize = 8;

export function TripBoard({
  trips,
  isLoading,
  hasError,
  retry,
  onUpdate,
  updatingTripId,
}: {
  trips: BoardTrip[];
  isLoading: boolean;
  hasError: boolean;
  retry: () => void;
  onUpdate?: (id: string, action: TripAction) => void;
  updatingTripId: string | null;
}) {
  const [activeCount, setActiveCount] = useState(pageSize);
  const [historyCount, setHistoryCount] = useState(pageSize);
  const active = trips.filter(({ status }) => status !== 'COMPLETED' && status !== 'CANCELLED');
  const history = trips.filter(({ status }) => status === 'COMPLETED' || status === 'CANCELLED');

  return (
    <section
      id="trip-board"
      tabIndex={-1}
      aria-labelledby="trip-board-heading"
      className="min-w-0 scroll-mt-4 rounded-xl border bg-card"
    >
      <div className="border-b px-4 py-4 sm:px-5">
        <h2 id="trip-board-heading" className="font-semibold">
          Trip board
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Departure and arrival times are shown in IST.
        </p>
      </div>
      {hasError ? (
        <div className="p-4">
          <RequestError message="Could not load trips." retry={retry} />
        </div>
      ) : isLoading ? (
        <p role="status" className="p-4 text-sm text-muted-foreground">
          Loading trips…
        </p>
      ) : (
        <Tabs defaultValue="active">
          <div className="px-4 pt-3 sm:px-5">
            <TabsList>
              <TabsTrigger value="active">Open trips ({active.length})</TabsTrigger>
              <TabsTrigger value="history">History ({history.length})</TabsTrigger>
            </TabsList>
          </div>
          {[
            {
              tab: 'active',
              list: active,
              count: activeCount,
              showMore: () => setActiveCount(activeCount + pageSize),
              empty: 'No open trips.',
            },
            {
              tab: 'history',
              list: history,
              count: historyCount,
              showMore: () => setHistoryCount(historyCount + pageSize),
              empty: 'No completed or cancelled trips yet.',
            },
          ].map(({ tab, list, count, showMore, empty }) => (
            <TabsContent key={tab} value={tab}>
              {list.length === 0 ? (
                <p className="p-5 text-sm text-muted-foreground">{empty}</p>
              ) : (
                <ul className="divide-y">
                  {list.slice(0, count).map((trip) => (
                    <li key={trip.id} className="space-y-2.5 px-4 py-4 sm:px-5">
                      <div className="flex items-start justify-between gap-3">
                        <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm font-semibold [overflow-wrap:anywhere]">
                          <span>{trip.source}</span>
                          <ArrowRight
                            aria-hidden="true"
                            className="size-3 shrink-0 text-muted-foreground"
                          />
                          <span className="sr-only"> to </span>
                          <span>{trip.destination}</span>
                        </p>
                        <span
                          className={cn(
                            'shrink-0 rounded-md px-2 py-1 text-xs font-medium',
                            tripStatusDisplay[trip.status].style
                          )}
                        >
                          {tripStatusDisplay[trip.status].label}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                        {trip.cargo}
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">
                        <span className="inline-flex items-center gap-1">
                          <Truck aria-hidden="true" className="size-3.5 shrink-0" />
                          {trip.vehicle.registration}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <UserRound aria-hidden="true" className="size-3.5 shrink-0" />
                          {trip.driver.name}
                        </span>
                      </div>
                      <dl className="grid grid-cols-2 gap-3 text-xs">
                        <div className="min-w-0">
                          <dt className="text-muted-foreground">Scheduled departure</dt>
                          <dd className="mt-0.5">
                            <time dateTime={trip.scheduledDeparture}>
                              {tripTime.format(new Date(trip.scheduledDeparture))}
                            </time>
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-muted-foreground">Estimated arrival</dt>
                          <dd className="mt-0.5">
                            <time dateTime={trip.estimatedArrival}>
                              {tripTime.format(new Date(trip.estimatedArrival))}
                            </time>
                          </dd>
                        </div>
                      </dl>
                      {tab === 'active' && onUpdate && (
                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <AlertDialog>
                            <AlertDialogTrigger
                              render={
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={updatingTripId === trip.id}
                                  className="h-9"
                                />
                              }
                            >
                              Cancel trip
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Cancel this trip?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  {trip.source} to {trip.destination} will move to history.
                                  {trip.status === 'DISPATCHED' &&
                                    ' The vehicle and driver will become available.'}
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Keep trip</AlertDialogCancel>
                                <AlertDialogCancel
                                  variant="destructive"
                                  onClick={() => onUpdate(trip.id, 'CANCELLED')}
                                >
                                  Cancel trip
                                </AlertDialogCancel>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                          <Button
                            size="sm"
                            className="h-9"
                            onClick={() =>
                              onUpdate(
                                trip.id,
                                trip.status === 'DISPATCHED' ? 'COMPLETED' : 'DISPATCHED'
                              )
                            }
                            disabled={updatingTripId === trip.id}
                          >
                            {trip.status === 'DISPATCHED' ? 'Complete trip' : 'Dispatch trip'}
                          </Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {list.length > count && (
                <div className="border-t px-4 py-3 sm:px-5">
                  <Button size="sm" variant="outline" className="h-9" onClick={showMore}>
                    Show more trips
                  </Button>
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </section>
  );
}
