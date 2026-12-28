import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import useSWR from 'swr';
import { ArrowRight, Clock3, Download, Plus, Route, Truck, Wrench } from 'lucide-react';
import { useSessionUser } from '@/components/auth/SessionGate';
import { navigationFor } from '@/components/layout/navigation';
import { FinanceTrend } from '@/components/finance-trend';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { RecentTrips } from '@/components/dashboard/RecentTrips';
import { ShiftNotes } from '@/components/dashboard/ShiftNotes';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { RequestError } from '@/components/ui/request-error';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchJson } from '@/lib/api-client';
import type { DashboardSnapshot } from '@/lib/operations-types';
import { exportToPDF } from '@/utils/pdfExport';

const number = new Intl.NumberFormat('en-IN');
const summary = [
  {
    label: 'Vehicles available',
    key: 'availableVehicles',
    icon: Truck,
    accent: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    label: 'Trips in transit',
    key: 'activeTrips',
    icon: Route,
    accent: 'text-blue-700 dark:text-blue-300',
  },
  {
    label: 'Trips to dispatch',
    key: 'pendingTrips',
    icon: Clock3,
    accent: 'text-muted-foreground',
  },
  {
    label: 'Vehicles in maintenance',
    key: 'maintenanceVehicles',
    icon: Wrench,
    accent: 'text-amber-800 dark:text-amber-300',
  },
] as const;

function FleetBreakdown({ data }: { data: DashboardSnapshot }) {
  const statuses = [
    { name: 'Available', count: data.availableVehicles, color: 'bg-emerald-600' },
    { name: 'On trips', count: data.activeVehicles, color: 'bg-blue-600' },
    { name: 'In maintenance', count: data.maintenanceVehicles, color: 'bg-amber-500' },
    {
      name: 'Retired',
      count:
        data.totalVehicles -
        data.activeVehicles -
        data.availableVehicles -
        data.maintenanceVehicles,
      color: 'bg-slate-400',
    },
  ];
  if (data.totalVehicles === 0)
    return (
      <p className="px-4 py-3 text-sm text-muted-foreground sm:px-5">
        No vehicles match this filter.
      </p>
    );

  return (
    <div className="space-y-2.5 px-4 py-3 sm:px-5">
      <div className="flex h-1.5 gap-px overflow-hidden rounded-full bg-muted" aria-hidden="true">
        {statuses
          .filter(({ count }) => count > 0)
          .map(({ name, count, color }) => (
            <span key={name} className={color} style={{ flexGrow: count }} />
          ))}
      </div>
      <p className="sr-only">{number.format(data.totalVehicles)} total vehicles</p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {statuses.map(({ name, count, color }) => (
          <li key={name} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-2 rounded-full ${color}`} />
            {name}{' '}
            <span className="font-semibold text-foreground tabular-nums">
              {number.format(count)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function csvCell(value: string | number) {
  if (typeof value === 'number') return String(value);
  // A vehicle type is user input and could otherwise be read as a spreadsheet formula.
  const escaped = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${escaped.replaceAll('"', '""')}"`;
}

export default function Dashboard() {
  const user = useSessionUser();
  const [vehicleType, setVehicleType] = useState('');
  const availablePages = navigationFor(user.role);
  const canViewTrips = availablePages.some(({ href }) => href === '/trips');
  const canViewFinance = availablePages.some(({ href }) => href === '/analytics');
  const canDispatch = user.role === 'ADMIN' || user.role === 'DISPATCHER';
  const params = new URLSearchParams({ includeTypes: '1' });
  if (vehicleType) params.set('type', vehicleType);
  const { data, isLoading, error, mutate } = useSWR<DashboardSnapshot>(
    `/api/dashboard?${params}`,
    fetchJson,
    { keepPreviousData: true }
  );
  const snapshot = !isLoading && !error ? data : undefined;

  function exportSnapshot(format: 'csv' | 'pdf') {
    if (!snapshot) return;
    const headers = ['Metric', 'Value'];
    const rows = [
      ['Vehicle type', vehicleType || 'All vehicle types'],
      ['Total vehicles', snapshot.totalVehicles],
      ...summary.map(({ key, label }) => [label, snapshot[key]]),
    ];
    if (format === 'pdf') {
      exportToPDF({
        title: 'Fleet snapshot',
        filename: 'transitops-fleet-snapshot.pdf',
        headers,
        data: rows,
      });
      return;
    }

    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
    const objectUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'transitops-fleet-snapshot.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  return (
    <div className="space-y-5">
      <Head>
        <title>Dashboard | TransitOps</title>
      </Head>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Operations dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Fleet availability, trips and shift handoff.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="outline" className="h-10" disabled={!snapshot} />}
            >
              <Download aria-hidden="true" /> Export snapshot
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => exportSnapshot('csv')}>
                Download CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => exportSnapshot('pdf')}>
                Download PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {canDispatch && (
            <Link
              href="/trips#dispatch"
              scroll={false}
              className={buttonVariants({ className: 'h-10' })}
            >
              <Plus aria-hidden="true" /> New dispatch
            </Link>
          )}
        </div>
      </header>

      <section aria-labelledby="fleet-snapshot" className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
          <div>
            <h2 id="fleet-snapshot" className="font-semibold">
              Fleet snapshot
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {snapshot ? (
                <>
                  <span>{number.format(snapshot.totalVehicles)} vehicles</span>
                  {snapshot.totalVehicles > 0 && (
                    <span> · {Math.round(snapshot.fleetUtilization)}% on trips</span>
                  )}
                </>
              ) : (
                'Vehicle and trip counts'
              )}
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <label
              htmlFor="fleet-vehicle-type"
              className="text-xs font-medium text-muted-foreground"
            >
              Vehicle type
            </label>
            <select
              id="fleet-vehicle-type"
              value={vehicleType}
              onChange={(event) => setVehicleType(event.target.value)}
              className="h-9 min-w-0 max-w-full flex-1 rounded-md border border-input bg-background px-2.5 text-sm sm:w-48 sm:flex-none"
              disabled={!data?.vehicleTypes.length}
            >
              <option value="">All vehicle types</option>
              {data?.vehicleTypes.map((type) => (
                <option value={type} key={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
        </div>
        {error ? (
          <div className="p-4">
            <RequestError message="Could not load fleet counts." retry={() => void mutate()} />
          </div>
        ) : (
          <div aria-busy={isLoading}>
            <dl className="grid grid-cols-2 gap-px bg-border md:grid-cols-4">
              {summary.map(({ label, key, icon: Icon, accent }) => (
                <div key={key} className="min-w-0 space-y-2 bg-card px-4 py-3 sm:px-5">
                  <dt className="flex items-center gap-1.5 text-sm font-medium">
                    <Icon
                      aria-hidden="true"
                      className={`hidden size-4 shrink-0 min-[360px]:block ${accent}`}
                    />
                    {label}
                  </dt>
                  <dd className="text-2xl leading-none font-semibold tabular-nums">
                    {snapshot ? number.format(snapshot[key]) : <Skeleton className="h-6 w-12" />}
                  </dd>
                </div>
              ))}
            </dl>
            {snapshot && <FleetBreakdown data={snapshot} />}
          </div>
        )}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {canViewTrips ? (
          <RecentTrips canDispatch={canDispatch} />
        ) : (
          canViewFinance && <FinanceTrend period="week" />
        )}
        <ShiftNotes />
        {canViewTrips && canViewFinance && <FinanceTrend period="week" />}
        <RecentActivity />
      </div>
      {canViewFinance && (
        <Link
          href="/analytics"
          className={buttonVariants({ variant: 'outline', className: 'h-9' })}
        >
          Open fleet analytics <ArrowRight aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
