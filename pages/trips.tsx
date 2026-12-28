import type { Driver, Vehicle } from '@prisma/client';
import { RequestError } from '@/components/ui/request-error';
import { useSessionUser } from '@/components/auth/SessionGate';
import { fetchJson } from '@/lib/api-client';
import React, { useState } from 'react';
import Head from 'next/head';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { MapPin, Package, Check, ChevronsUpDown, Download } from 'lucide-react';
import { exportToPDF } from '@/utils/pdfExport';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import useSWR from 'swr';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Separator } from '@/components/ui/separator';
import { TripBoard, type BoardTrip, type TripAction } from '@/components/trips/TripBoard';

const tripSchema = z
  .object({
    source: z.string().min(1, 'Source is required'),
    destination: z.string().min(1, 'Destination is required'),
    vehicleId: z.string().min(1, 'Vehicle is required'),
    driverId: z.string().min(1, 'Driver is required'),
    cargo: z.string().min(1, 'Cargo details are required'),
    weight: z.number({ message: 'Enter a weight' }).positive('Weight must be positive'),
    distance: z.number({ message: 'Enter a distance' }).positive('Distance must be positive'),
    departure: z.string().min(1, 'Enter a departure time'),
    arrival: z.string().min(1, 'Enter an arrival time'),
  })
  .refine(
    ({ departure, arrival }) => !departure || !arrival || new Date(arrival) > new Date(departure),
    {
      path: ['arrival'],
      message: 'Estimated arrival must be after departure',
    }
  );

type TripFormValues = z.infer<typeof tripSchema>;

export default function Trips() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const user = useSessionUser();
  const [updatingTripId, setUpdatingTripId] = useState<string | null>(null);
  const [vehicleOpen, setVehicleOpen] = useState(false);
  const [driverOpen, setDriverOpen] = useState(false);

  const canCreate = user?.role === 'DISPATCHER' || user?.role === 'ADMIN';

  const form = useForm<TripFormValues>({
    resolver: zodResolver(tripSchema),
    mode: 'onChange',
    defaultValues: {
      source: '',
      destination: '',
      vehicleId: '',
      driverId: '',
      cargo: '',
      departure: '',
      arrival: '',
    },
  });

  const [vehicleId, driverId] = useWatch({
    control: form.control,
    name: ['vehicleId', 'driverId'],
  });
  const {
    data: vehicles = [],
    error: vehiclesError,
    mutate: refreshVehicles,
  } = useSWR<Vehicle[]>(canCreate ? '/api/vehicles' : null, fetchJson);
  const {
    data: drivers = [],
    error: driversError,
    mutate: refreshDrivers,
  } = useSWR<(Omit<Driver, 'licenseExpiry'> & { licenseExpiry: string })[]>(
    canCreate ? '/api/drivers' : null,
    fetchJson
  );
  const {
    data: trips = [],
    mutate: mutateTrips,
    isLoading: tripsLoading,
    error: tripsError,
  } = useSWR<BoardTrip[]>('/api/trips', fetchJson);

  const refreshDispatch = () => {
    void Promise.all([mutateTrips(), refreshVehicles(), refreshDrivers()]);
  };

  const onSubmit = async (data: TripFormValues) => {
    setIsSubmitting(true);

    try {
      const scheduledDeparture = new Date(data.departure).toISOString();
      const estimatedArrival = new Date(data.arrival).toISOString();

      const res = await fetch('/api/trips', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          source: data.source,
          destination: data.destination,
          vehicleId: data.vehicleId,
          driverId: data.driverId,
          cargo: data.cargo,
          weight: data.weight,
          distance: data.distance,
          scheduledDeparture,
          estimatedArrival,
        }),
      });

      const result = await res.json();
      if (!res.ok) {
        toast.error('Dispatch failed', { description: result.message || 'Failed to create trip' });
      } else {
        toast.success('Trip Dispatched', {
          description: `Successfully dispatched trip from ${data.source} to ${data.destination}.`,
        });
        form.reset();
        refreshDispatch();
      }
      // eslint-disable-next-line unused-imports/no-unused-vars
    } catch (error) {
      toast.error('Error', { description: 'Something went wrong' });
    }

    setIsSubmitting(false);
  };

  const handleUpdateTripStatus = async (tripId: string, newStatus: TripAction) => {
    setUpdatingTripId(tripId);
    try {
      const res = await fetch(`/api/trips/${tripId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        toast.error(`Failed to ${newStatus.toLowerCase()} trip`, {
          description: errorData.message || 'Something went wrong',
        });
      } else {
        toast.success('Trip updated', {
          description: `Trip has been successfully ${newStatus.toLowerCase()}.`,
        });
        refreshDispatch();
      }
      // eslint-disable-next-line unused-imports/no-unused-vars
    } catch (error) {
      toast.error('Error', { description: 'Failed to connect to the server' });
    } finally {
      setUpdatingTripId(null);
    }
  };

  const handleExportPDF = () => {
    if (!trips || trips.length === 0) return;
    exportToPDF({
      title: 'Trips Directory',
      filename: 'trips_directory.pdf',
      headers: ['Source', 'Destination', 'Vehicle', 'Driver', 'Status', 'Date'],
      data: trips.map((t) => [
        t.source,
        t.destination,
        t.vehicle?.registration || 'Unassigned',
        t.driver?.name || 'Unassigned',
        t.status,
        new Date(t.scheduledDeparture).toLocaleDateString(),
      ]),
    });
  };

  return (
    <>
      <Head>
        <title>Trips & Dispatch | TransitOps</title>
      </Head>

      <div className="space-y-8 p-1 sm:p-4">
        {/* Classy Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-border/60">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-bold tracking-tight">Trips & Dispatch</h1>
            <p className="text-sm text-muted-foreground">
              Create new trips and monitor active dispatch operations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canCreate && (
              <a href="#dispatch" className={buttonVariants({ className: 'h-9' })}>
                New dispatch
              </a>
            )}
            <Button
              variant="outline"
              onClick={handleExportPDF}
              disabled={!trips.length}
              className="h-9"
            >
              <Download className="mr-2 h-4 w-4" /> Export PDF
            </Button>
          </div>
        </div>

        <div
          className={cn(
            'grid items-start gap-5',
            canCreate && 'lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]'
          )}
        >
          <TripBoard
            trips={trips}
            isLoading={tripsLoading}
            hasError={Boolean(tripsError)}
            retry={() => void mutateTrips()}
            onUpdate={canCreate ? handleUpdateTripStatus : undefined}
            updatingTripId={updatingTripId}
          />
          {canCreate && (
            <Card
              id="dispatch"
              role="region"
              aria-labelledby="dispatch-heading"
              tabIndex={-1}
              className="min-w-0 scroll-mt-4"
            >
              <CardHeader className="bg-muted/30 border-b border-border pb-4">
                <CardTitle>
                  <h2 id="dispatch-heading">Create New Trip</h2>
                </CardTitle>
                <CardDescription>
                  Enter a route and choose an available vehicle and driver. Times use your device’s
                  time zone.
                </CardDescription>
              </CardHeader>
              <div className="p-4 sm:p-6">
                {(vehiclesError || driversError) && (
                  <RequestError
                    message="Could not load assignment options."
                    retry={refreshDispatch}
                  />
                )}
                <form id="trip-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2 col-span-2 sm:col-span-1">
                      <Label htmlFor="trip-source">Source Origin</Label>
                      <div className="relative">
                        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          placeholder="e.g. Warehouse A"
                          className="pl-9"
                          id="trip-source"
                          {...form.register('source')}
                        />
                      </div>
                      {form.formState.errors.source && (
                        <p className="text-sm text-destructive">
                          {form.formState.errors.source.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 col-span-2 sm:col-span-1">
                      <Label htmlFor="trip-destination">Destination</Label>
                      <div className="relative">
                        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          placeholder="e.g. Distribution Center B"
                          className="pl-9"
                          id="trip-destination"
                          {...form.register('destination')}
                        />
                      </div>
                      {form.formState.errors.destination && (
                        <p className="text-sm text-destructive">
                          {form.formState.errors.destination.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <Separator />

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2 col-span-2 sm:col-span-1">
                      <Label htmlFor="trip-vehicle">Assign Vehicle</Label>
                      <Popover open={vehicleOpen} onOpenChange={setVehicleOpen}>
                        <PopoverTrigger
                          render={
                            <Button
                              variant="outline"
                              role="combobox"
                              aria-expanded={vehicleOpen}
                              id="trip-vehicle"
                              aria-label="Assign Vehicle"
                              className={cn(
                                'w-full justify-between',
                                !vehicleId && 'text-muted-foreground'
                              )}
                            />
                          }
                        >
                          {vehicleId
                            ? vehicles.find((v) => v.id === vehicleId)?.registration
                            : 'Search vehicle...'}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </PopoverTrigger>
                        <PopoverContent className="w-[300px] p-0" align="start">
                          <Command>
                            <CommandInput placeholder="Search by registration or type..." />
                            <CommandList>
                              <CommandEmpty>No vehicle found.</CommandEmpty>
                              <CommandGroup>
                                {vehicles
                                  .filter((v) => v.status === 'AVAILABLE')
                                  .map((v) => (
                                    <CommandItem
                                      key={v.id}
                                      value={v.registration + ' ' + v.type}
                                      onSelect={() => {
                                        form.setValue('vehicleId', v.id, { shouldValidate: true });
                                        setVehicleOpen(false);
                                      }}
                                    >
                                      <Check
                                        className={cn(
                                          'mr-2 h-4 w-4',
                                          vehicleId === v.id ? 'opacity-100' : 'opacity-0'
                                        )}
                                      />
                                      {v.registration} ({v.type})
                                    </CommandItem>
                                  ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      {form.formState.errors.vehicleId && (
                        <p className="text-sm text-destructive">
                          {form.formState.errors.vehicleId.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 col-span-2 sm:col-span-1">
                      <Label htmlFor="trip-driver">Assign Driver</Label>
                      <Popover open={driverOpen} onOpenChange={setDriverOpen}>
                        <PopoverTrigger
                          render={
                            <Button
                              variant="outline"
                              role="combobox"
                              aria-expanded={driverOpen}
                              id="trip-driver"
                              aria-label="Assign Driver"
                              className={cn(
                                'w-full justify-between',
                                !driverId && 'text-muted-foreground'
                              )}
                            />
                          }
                        >
                          {driverId
                            ? drivers.find((d) => d.id === driverId)?.name
                            : 'Search driver...'}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </PopoverTrigger>
                        <PopoverContent className="w-[300px] p-0" align="start">
                          <Command>
                            <CommandInput placeholder="Search by name..." />
                            <CommandList>
                              <CommandEmpty>No driver found.</CommandEmpty>
                              <CommandGroup>
                                {drivers
                                  .filter(
                                    (d) =>
                                      d.status === 'AVAILABLE' &&
                                      new Date(d.licenseExpiry) > new Date()
                                  )
                                  .map((d) => (
                                    <CommandItem
                                      key={d.id}
                                      value={d.name}
                                      onSelect={() => {
                                        form.setValue('driverId', d.id, { shouldValidate: true });
                                        setDriverOpen(false);
                                      }}
                                    >
                                      <Check
                                        className={cn(
                                          'mr-2 h-4 w-4',
                                          driverId === d.id ? 'opacity-100' : 'opacity-0'
                                        )}
                                      />
                                      {d.name}
                                    </CommandItem>
                                  ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      {form.formState.errors.driverId && (
                        <p className="text-sm text-destructive">
                          {form.formState.errors.driverId.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <Separator />

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2 col-span-2">
                      <Label htmlFor="trip-cargo">Cargo Details</Label>
                      <div className="relative">
                        <Package className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          placeholder="Description of goods"
                          className="pl-9"
                          id="trip-cargo"
                          {...form.register('cargo')}
                        />
                      </div>
                      {form.formState.errors.cargo && (
                        <p className="text-sm text-destructive">
                          {form.formState.errors.cargo.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 col-span-2 sm:col-span-1">
                      <Label htmlFor="trip-weight">Weight (kg)</Label>
                      <Input
                        id="trip-weight"
                        type="number"
                        step="any"
                        {...form.register('weight', { valueAsNumber: true })}
                      />
                      {form.formState.errors.weight && (
                        <p className="text-sm text-destructive">
                          {form.formState.errors.weight.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2 col-span-2 sm:col-span-1">
                      <Label htmlFor="trip-distance">Planned distance (km)</Label>
                      <Input
                        id="trip-distance"
                        type="number"
                        step="any"
                        {...form.register('distance', { valueAsNumber: true })}
                      />
                      {form.formState.errors.distance && (
                        <p className="text-sm text-destructive">
                          {form.formState.errors.distance.message}
                        </p>
                      )}
                    </div>
                    {(['departure', 'arrival'] as const).map((field) => (
                      <div className="min-w-0 space-y-2 col-span-2 sm:col-span-1" key={field}>
                        <Label htmlFor={`trip-${field}`}>
                          {field === 'departure' ? 'Scheduled departure' : 'Estimated arrival'}
                        </Label>
                        <Input
                          id={`trip-${field}`}
                          type="datetime-local"
                          className="w-full"
                          {...form.register(field)}
                        />
                        {form.formState.errors[field] && (
                          <p className="text-sm text-destructive">
                            {form.formState.errors[field]?.message}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </form>
              </div>
              <div className="p-6 border-t border-border bg-muted/10">
                <Button type="submit" form="trip-form" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? 'Dispatching...' : 'Create & Dispatch Trip'}
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
