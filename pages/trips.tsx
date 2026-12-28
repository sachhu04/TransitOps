import type { Driver, Trip, Vehicle } from '@prisma/client';
import { RequestError } from '@/components/ui/request-error';
import { useSessionUser } from '@/components/auth/SessionGate';
import { fetchJson } from '@/lib/api-client';
import React, { useState } from 'react';
import Head from 'next/head';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { MapPin, Package, Truck, Users, Check, ChevronsUpDown, Download } from 'lucide-react';
import { exportToPDF } from '@/utils/pdfExport';
import { Button } from '@/components/ui/button';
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
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';

const tripSchema = z.object({
  source: z.string().min(1, 'Source is required'),
  destination: z.string().min(1, 'Destination is required'),
  vehicleId: z.string().min(1, 'Vehicle is required'),
  driverId: z.string().min(1, 'Driver is required'),
  cargo: z.string().min(1, 'Cargo details are required'),
  weight: z.number({ message: 'Enter a weight' }).positive('Weight must be positive'),
  distance: z.number({ message: 'Enter a distance' }).positive('Distance must be positive'),
  departure: z.string().min(1, 'Enter a departure time'),
  arrival: z.string().min(1, 'Enter an arrival time'),
});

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
  } = useSWR<
    (Omit<Trip, 'scheduledDeparture' | 'estimatedArrival'> & {
      scheduledDeparture: string;
      estimatedArrival: string;
      vehicle: Pick<Vehicle, 'registration'>;
      driver: Pick<Driver, 'name'>;
    })[]
  >('/api/trips', fetchJson);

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

  const handleUpdateTripStatus = async (
    tripId: string,
    newStatus: 'DISPATCHED' | 'COMPLETED' | 'CANCELLED'
  ) => {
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

  const activeTrips = trips
    .filter((t) => t.status === 'DISPATCHED' || t.status === 'ASSIGNED' || t.status === 'DRAFT')
    .slice(0, 5);
  const pastTrips = trips
    .filter((t) => t.status === 'COMPLETED' || t.status === 'CANCELLED')
    .slice(0, 10);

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

  const bentoCardStyle =
    'group hover:border-border/80 transition-all duration-300 hover:shadow-md flex flex-col';

  return (
    <>
      <Head>
        <title>Trips & Dispatch | TransitOps</title>
      </Head>

      <div className="flex-1 space-y-8 p-1 sm:p-4 h-[calc(100vh-140px)] flex flex-col">
        {/* Classy Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-border/60">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-bold tracking-tight">Trips & Dispatch</h1>
            <p className="text-sm text-muted-foreground">
              Create new trips and monitor active dispatch operations.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleExportPDF}>
              <Download className="mr-2 h-4 w-4" /> Export PDF
            </Button>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6 flex-1 min-h-0">
          {/* Left Panel - Creation Form */}
          {canCreate ? (
            <Card
              className={`flex flex-col h-full overflow-hidden border-border shadow-sm ${bentoCardStyle}`}
            >
              <CardHeader className="bg-muted/30 border-b border-border pb-4">
                <CardTitle>Create New Trip</CardTitle>
                <CardDescription>
                  Enter trip details to assign a vehicle and driver.
                </CardDescription>
              </CardHeader>
              <div className="overflow-y-auto flex-1 p-6">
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
          ) : (
            <Card className="flex flex-col items-center justify-center h-full overflow-hidden border-border shadow-sm bg-muted/30">
              <CardTitle className="text-muted-foreground mb-2">Permission Denied</CardTitle>
              <CardDescription>You do not have permission to dispatch trips.</CardDescription>
            </Card>
          )}

          {/* Right Panel - Dispatch Board & History */}
          <Card
            className={cn(
              'flex flex-col h-full overflow-hidden border-border shadow-sm bg-muted/10',
              bentoCardStyle,
              canCreate ? '' : 'lg:col-span-2'
            )}
          >
            <CardHeader className="bg-muted/30 border-b border-border pb-4">
              <CardTitle>Dispatch Operations</CardTitle>
              <CardDescription>Monitor active operations and past history.</CardDescription>
            </CardHeader>
            <div className="flex-1 p-6 overflow-hidden flex flex-col">
              <Tabs defaultValue="active" className="h-full flex flex-col">
                <TabsList className="grid w-full grid-cols-2 mb-4 shrink-0">
                  <TabsTrigger value="active">Active Trips</TabsTrigger>
                  <TabsTrigger value="history">History</TabsTrigger>
                </TabsList>

                <TabsContent value="active" className="flex-1 overflow-y-auto space-y-6 mt-0 pr-2">
                  {tripsError ? (
                    <RequestError
                      message="Could not load trips."
                      retry={() => void mutateTrips()}
                    />
                  ) : tripsLoading ? (
                    Array(3)
                      .fill(0)
                      .map((_, i) => (
                        <div
                          key={`skel-active-${i}`}
                          className="bg-card p-4 rounded-xl border border-border shadow-sm space-y-4"
                        >
                          <Skeleton className="h-6 w-1/3" />
                          <Skeleton className="h-16 w-full" />
                          <Skeleton className="h-4 w-1/2" />
                        </div>
                      ))
                  ) : activeTrips.length === 0 ? (
                    <div className="text-center text-muted-foreground py-8">No active trips.</div>
                  ) : (
                    activeTrips.map((trip) => (
                      <div
                        key={trip.id}
                        className="bg-card p-4 rounded-xl border border-border shadow-sm relative overflow-hidden"
                      >
                        <div className="absolute top-0 left-0 w-1 h-full bg-info"></div>

                        <div className="flex justify-between items-start mb-4 pl-2">
                          <div>
                            <h4 className="font-semibold">{trip.id}</h4>
                            <p className="text-xs text-muted-foreground">{trip.cargo}</p>
                          </div>
                          <Badge variant="secondary" className="bg-info/10 text-info">
                            {trip.status}
                          </Badge>
                        </div>

                        <div className="pl-2 mb-6">
                          <div className="relative pl-6 pb-4 border-l-2 border-muted">
                            <div className="absolute w-3 h-3 bg-card border-2 border-primary rounded-full -left-[7px] top-1"></div>
                            <p className="text-sm font-medium">{trip.source}</p>
                            <p className="text-xs text-muted-foreground">
                              Dep:{' '}
                              {new Date(trip.scheduledDeparture).toLocaleDateString('en-IN', {
                                timeZone: 'Asia/Kolkata',
                              })}
                            </p>
                          </div>
                          <div className="relative pl-6">
                            <div className="absolute w-3 h-3 bg-muted border-2 border-muted-foreground rounded-full -left-[7px] top-1"></div>
                            <p className="text-sm font-medium">{trip.destination}</p>
                            <p className="text-xs text-muted-foreground">
                              ETA:{' '}
                              {new Date(trip.estimatedArrival).toLocaleDateString('en-IN', {
                                timeZone: 'Asia/Kolkata',
                              })}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pl-2 pt-4 border-t border-border">
                          <div className="flex items-center gap-2">
                            <Truck className="w-4 h-4 text-muted-foreground" />
                            <span className="text-xs font-medium">
                              {trip.vehicle?.registration || trip.vehicleId}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Users className="w-4 h-4 text-muted-foreground" />
                            <span className="text-xs font-medium">
                              {trip.driver?.name || 'Assigned Driver'}
                            </span>
                          </div>
                        </div>

                        {canCreate && (
                          <div className="flex flex-wrap justify-end gap-3 pt-4 pl-2 mt-4 border-t border-border">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleUpdateTripStatus(trip.id, 'CANCELLED')}
                              disabled={updatingTripId === trip.id}
                              className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/20"
                            >
                              Cancel Trip
                            </Button>
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() =>
                                handleUpdateTripStatus(
                                  trip.id,
                                  trip.status === 'DISPATCHED' ? 'COMPLETED' : 'DISPATCHED'
                                )
                              }
                              disabled={updatingTripId === trip.id}
                            >
                              {trip.status === 'DISPATCHED' ? 'Complete Trip' : 'Dispatch Trip'}
                            </Button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </TabsContent>

                <TabsContent value="history" className="flex-1 overflow-y-auto space-y-6 mt-0 pr-2">
                  {tripsError ? (
                    <RequestError
                      message="Could not load trips."
                      retry={() => void mutateTrips()}
                    />
                  ) : tripsLoading ? (
                    Array(3)
                      .fill(0)
                      .map((_, i) => (
                        <div
                          key={`skel-history-${i}`}
                          className="bg-card p-4 rounded-xl border border-border shadow-sm space-y-4"
                        >
                          <Skeleton className="h-6 w-1/3" />
                          <Skeleton className="h-16 w-full" />
                          <Skeleton className="h-4 w-1/2" />
                        </div>
                      ))
                  ) : pastTrips.length === 0 ? (
                    <div className="text-center text-muted-foreground py-8">
                      No past trips found.
                    </div>
                  ) : (
                    pastTrips.map((trip) => (
                      <div
                        key={trip.id}
                        className="bg-card p-4 rounded-xl border border-border shadow-sm relative overflow-hidden"
                      >
                        <div
                          className={`absolute top-0 left-0 w-1 h-full ${trip.status === 'COMPLETED' ? 'bg-green-500' : 'bg-destructive'}`}
                        ></div>

                        <div className="flex justify-between items-start mb-4 pl-2">
                          <div>
                            <h4 className="font-semibold">{trip.id}</h4>
                            <p className="text-xs text-muted-foreground">{trip.cargo}</p>
                          </div>
                          <Badge
                            variant="secondary"
                            className={
                              trip.status === 'COMPLETED'
                                ? 'bg-green-500/10 text-green-500'
                                : 'bg-destructive/10 text-destructive'
                            }
                          >
                            {trip.status}
                          </Badge>
                        </div>

                        <div className="pl-2 mb-6">
                          <div className="relative pl-6 pb-4 border-l-2 border-muted">
                            <div className="absolute w-3 h-3 bg-card border-2 border-primary rounded-full -left-[7px] top-1"></div>
                            <p className="text-sm font-medium">{trip.source}</p>
                            <p className="text-xs text-muted-foreground">
                              Dep:{' '}
                              {new Date(trip.scheduledDeparture).toLocaleDateString('en-IN', {
                                timeZone: 'Asia/Kolkata',
                              })}
                            </p>
                          </div>
                          <div className="relative pl-6">
                            <div className="absolute w-3 h-3 bg-muted border-2 border-muted-foreground rounded-full -left-[7px] top-1"></div>
                            <p className="text-sm font-medium">{trip.destination}</p>
                            <p className="text-xs text-muted-foreground">
                              ETA:{' '}
                              {new Date(trip.estimatedArrival).toLocaleDateString('en-IN', {
                                timeZone: 'Asia/Kolkata',
                              })}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pl-2 pt-4 border-t border-border">
                          <div className="flex items-center gap-2">
                            <Truck className="w-4 h-4 text-muted-foreground" />
                            <span className="text-xs font-medium">
                              {trip.vehicle?.registration || trip.vehicleId}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Users className="w-4 h-4 text-muted-foreground" />
                            <span className="text-xs font-medium">
                              {trip.driver?.name || 'Assigned Driver'}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
