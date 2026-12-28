import { RequestError } from '@/components/ui/request-error';
import { useSessionUser } from '@/components/auth/SessionGate';
import { fetchJson } from '@/lib/api-client';
import React from 'react';
import Head from 'next/head';
import { Wrench, CheckCircle2, Clock, Check, ChevronsUpDown, Download } from 'lucide-react';
import { exportToPDF } from '@/utils/pdfExport';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import useSWR from 'swr';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';

export default function Maintenance() {
  const user = useSessionUser();
  const canManage = ['ADMIN', 'FLEET_MANAGER'].includes(user.role);
  const {
    data: vehiclesData,
    error: vehiclesError,
    mutate: refreshVehicles,
  } = useSWR<{ id: string; registration: string; type: string; status: string }[]>(
    canManage ? '/api/vehicles' : null,
    fetchJson
  );
  const {
    data: logsData,
    mutate: mutateLogs,
    isLoading: logsLoading,
    error: logsError,
  } = useSWR('/api/maintenance', fetchJson);
  const vehicles = Array.isArray(vehiclesData) ? vehiclesData : [];
  const logs = Array.isArray(logsData) ? logsData : [];

  const [vehicleOpen, setVehicleOpen] = React.useState(false);
  const [selectedVehicle, setSelectedVehicle] = React.useState<string>('');
  const [service, setService] = React.useState('');
  const [technician, setTechnician] = React.useState('');
  const [cost, setCost] = React.useState('');
  const [date, setDate] = React.useState('');
  const [status, setStatus] = React.useState('SCHEDULED');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    if (!selectedVehicle || !service || !technician || !cost || !date) {
      toast.error('Please fill in all required fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/maintenance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          vehicleId: selectedVehicle,
          service,
          technician,
          cost: Number(cost),
          date,
          status,
        }),
      });

      if (!res.ok) throw new Error((await res.json()).message ?? 'Failed to save record');

      toast.success('Maintenance record saved successfully!');

      // Reset form
      setSelectedVehicle('');
      setService('');
      setTechnician('');
      setCost('');
      setDate('');
      setStatus('SCHEDULED');

      void Promise.all([mutateLogs(), refreshVehicles()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save record.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateLogStatus = async (id: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/maintenance/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error((await res.json()).message ?? 'Failed to update status');
      toast.success('Status updated successfully!');
      void Promise.all([mutateLogs(), refreshVehicles()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update status.');
    }
  };

  const handleExportPDF = () => {
    if (!logs || logs.length === 0) return;
    exportToPDF({
      title: 'Maintenance Logs',
      filename: 'maintenance_logs.pdf',
      headers: ['Vehicle', 'Service', 'Date', 'Cost', 'Technician', 'Status'],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data: logs.map((log: any) => [
        log.vehicle?.registration || log.vehicleId,
        log.service,
        new Date(log.date).toLocaleDateString(),
        `₹${log.cost}`,
        log.technician || 'N/A',
        log.status,
      ]),
    });
  };

  const bentoCardStyle =
    'group hover:border-border/80 transition-all duration-300 hover:shadow-md flex flex-col';

  return (
    <>
      <Head>
        <title>Maintenance | TransitOps</title>
      </Head>

      <div className="space-y-6 p-1">
        {/* Classy Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-border/60">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-bold tracking-tight">Maintenance & Repairs</h1>
            <p className="text-sm text-muted-foreground">
              Schedule service and view vehicle maintenance history.
            </p>
          </div>
        </div>

        <div className="grid items-start gap-5 xl:grid-cols-3">
          {/* Left Panel - Schedule Form */}
          {canManage && (
            <Card className={`flex min-w-0 flex-col xl:col-span-1 ${bentoCardStyle}`}>
              <CardHeader className="bg-muted/30 border-b border-border pb-4">
                <CardTitle>Schedule Service</CardTitle>
                <CardDescription>
                  Log a new maintenance record or schedule an upcoming service.
                </CardDescription>
              </CardHeader>
              <form
                id="maintenance-form"
                onSubmit={handleSave}
                className="space-y-4 px-4 py-1 sm:px-5"
              >
                {vehiclesError && (
                  <RequestError
                    message="Could not load vehicles."
                    retry={() => void refreshVehicles()}
                  />
                )}

                <div className="space-y-2">
                  <Label htmlFor="service-vehicle">Vehicle</Label>
                  <Popover open={vehicleOpen} onOpenChange={setVehicleOpen}>
                    <PopoverTrigger
                      render={
                        <Button
                          variant="outline"
                          role="combobox"
                          id="service-vehicle"
                          aria-label="Vehicle"
                          aria-expanded={vehicleOpen}
                          className={cn(
                            'w-full justify-between',
                            !selectedVehicle && 'text-muted-foreground'
                          )}
                        />
                      }
                    >
                      {selectedVehicle
                        ? vehicles.find((vehicle) => vehicle.id === selectedVehicle)?.registration
                        : 'Search vehicle...'}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </PopoverTrigger>
                    <PopoverContent className="w-[300px] p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Search by registration or type..." />
                        <CommandList>
                          <CommandEmpty>No vehicle found.</CommandEmpty>
                          <CommandGroup>
                            {vehicles.map((v) => (
                              <CommandItem
                                key={v.id}
                                value={v.registration + ' ' + v.type}
                                onSelect={() => {
                                  setSelectedVehicle(v.id);
                                  setVehicleOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    'mr-2 h-4 w-4',
                                    selectedVehicle === v.id ? 'opacity-100' : 'opacity-0'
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
                </div>
                <div className="space-y-2">
                  <Label htmlFor="service-service">Service type</Label>
                  <Input
                    id="service-service"
                    required
                    placeholder="e.g. Oil Change, Brake Inspection"
                    value={service}
                    onChange={(e) => setService(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="service-technician">Technician or shop</Label>
                  <Input
                    id="service-technician"
                    required
                    placeholder="Name of technician or external shop"
                    value={technician}
                    onChange={(e) => setTechnician(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="service-cost">Cost (₹)</Label>
                  <Input
                    id="service-cost"
                    required
                    min="0"
                    step="0.01"
                    type="number"
                    placeholder="₹0.00"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="service-date">Service date</Label>
                  <Input
                    id="service-date"
                    required
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="service-status">Status</Label>
                  <Select
                    items={{
                      SCHEDULED: 'Scheduled',
                      IN_PROGRESS: 'In progress (vehicle in shop)',
                      COMPLETED: 'Completed',
                    }}
                    value={status}
                    onValueChange={(val) => setStatus(val || 'SCHEDULED')}
                  >
                    <SelectTrigger id="service-status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="IN_PROGRESS">In progress (vehicle in shop)</SelectItem>
                      <SelectItem value="SCHEDULED">Scheduled</SelectItem>
                      <SelectItem value="COMPLETED">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </form>
              <div className="border-t px-4 pt-4 sm:px-5">
                <Button
                  className="h-10 w-full"
                  type="submit"
                  form="maintenance-form"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Saving...' : 'Save Record'}
                </Button>
              </div>
            </Card>
          )}

          {/* Right Panel - Service History */}
          <Card
            className={cn(
              'flex min-w-0 flex-col',
              bentoCardStyle,
              canManage ? 'xl:col-span-2' : 'xl:col-span-3'
            )}
          >
            <CardHeader className="border-b flex flex-wrap items-start justify-between gap-3 pb-4">
              <div>
                <CardTitle>Service History</CardTitle>
                <CardDescription>Recent maintenance logs across the fleet.</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={handleExportPDF} disabled={!logs.length}>
                <Download className="mr-2 h-4 w-4" /> Export PDF
              </Button>
            </CardHeader>
            <div className="px-4 py-1 sm:px-5">
              <div className="relative border-l-2 border-muted ml-3 space-y-8 pb-4">
                {logsError ? (
                  <RequestError
                    message="Could not load maintenance records."
                    retry={() => void mutateLogs()}
                  />
                ) : logsLoading ? (
                  Array(4)
                    .fill(0)
                    .map((_, i) => (
                      <div key={`skel-${i}`} className="relative pl-6">
                        <div className="absolute w-6 h-6 bg-card border-2 border-border rounded-full -left-[13px] top-0 flex items-center justify-center">
                          <Skeleton className="w-3 h-3 rounded-full" />
                        </div>
                        <div className="bg-card border border-border p-4 rounded-xl shadow-sm">
                          <Skeleton className="h-6 w-1/3 mb-2" />
                          <Skeleton className="h-4 w-1/4 mb-4" />
                          <Separator className="my-2" />
                          <Skeleton className="h-4 w-full" />
                        </div>
                      </div>
                    ))
                ) : logs.length === 0 ? (
                  <p className="text-muted-foreground pl-6">No maintenance records found.</p>
                ) : (
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  logs.map((log: Record<string, any>) => (
                    <div key={log.id} className="relative pl-6">
                      <div className="absolute w-6 h-6 bg-card border-2 border-border rounded-full -left-[13px] top-0 flex items-center justify-center">
                        {log.status === 'COMPLETED' ? (
                          <CheckCircle2 className="w-3 h-3 text-success" />
                        ) : log.status === 'IN_PROGRESS' ? (
                          <Wrench className="w-3 h-3 text-info" />
                        ) : (
                          <Clock className="w-3 h-3 text-warning" />
                        )}
                      </div>

                      <div className="bg-card border border-border p-4 rounded-xl shadow-sm">
                        <div className="mb-2 flex flex-wrap justify-between gap-2">
                          <div>
                            <h4 className="font-semibold">{log.service}</h4>
                            <p className="text-sm text-primary font-medium">
                              {log.vehicle?.registration || log.vehicleId}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-semibold">₹{log.cost}</span>
                            <p className="text-xs text-muted-foreground">
                              {new Date(log.date).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <Separator className="my-2" />
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                          <span className="text-muted-foreground">
                            Technician: {log.technician || 'N/A'}
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`font-medium ${
                                log.status === 'COMPLETED'
                                  ? 'text-success'
                                  : log.status === 'IN_PROGRESS'
                                    ? 'text-info'
                                    : 'text-warning'
                              }`}
                            >
                              {log.status.replace('_', ' ')}
                            </span>
                            {log.status === 'IN_PROGRESS' && canManage && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 text-xs px-2"
                                onClick={() => updateLogStatus(log.id, 'COMPLETED')}
                              >
                                <CheckCircle2 className="w-3 h-3 mr-1" /> Mark Done
                              </Button>
                            )}
                            {log.status === 'SCHEDULED' && canManage && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 text-xs px-2"
                                onClick={() => updateLogStatus(log.id, 'IN_PROGRESS')}
                              >
                                <Wrench className="w-3 h-3 mr-1" /> Start
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
