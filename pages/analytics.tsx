import { RequestError } from '@/components/ui/request-error';
import { FinanceTrend } from '@/components/finance-trend';
import type { DashboardMetrics } from '@/lib/operations-types';
import { fetchJson } from '@/lib/api-client';
import React from 'react';
import Head from 'next/head';
import { PageActions, PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { exportToPDF } from '@/utils/pdfExport';
import { Download } from 'lucide-react';
import useSWR from 'swr';
import { Skeleton } from '@/components/ui/skeleton';

type VehicleReport = {
  id: string;
  registration: string;
  totalDistance: number;
  fuelEfficiency: number;
  fuelCost: number;
  maintenanceCost: number;
  operationalCost: number;
  revenue: number;
  roi: number | null;
};

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export default function Analytics() {
  const {
    data: reportsData,
    isLoading: reportsLoading,
    error: reportError,
    mutate: refreshReports,
  } = useSWR<VehicleReport[]>('/api/reports', fetchJson);
  const {
    data: dashboard,
    isLoading: dashLoading,
    error: metricsError,
    mutate: refreshMetrics,
  } = useSWR<DashboardMetrics>('/api/dashboard', fetchJson);

  const reports = Array.isArray(reportsData) ? reportsData : [];

  const roiValues = reports.flatMap(({ roi }) => (roi === null ? [] : [roi]));
  const avgRoi = roiValues.length
    ? roiValues.reduce((sum, roi) => sum + roi, 0) / roiValues.length
    : null;

  const topCostliestVehicles = [...reports]
    .filter((vehicle) => vehicle.operationalCost > 0)
    .sort((a, b) => b.operationalCost - a.operationalCost)
    .slice(0, 5);

  const handleExportCSV = () => {
    if (!reports.length) return;
    const headers = [
      'Vehicle',
      'Total Distance',
      'Fuel Efficiency',
      'Fuel Cost',
      'Maintenance Cost',
      'Fuel and Maintenance Cost',
      'Revenue',
      'ROI',
    ];
    const csvContent = [
      headers.join(','),
      ...reports.map((r) =>
        [
          r.registration,
          r.totalDistance,
          r.fuelEfficiency,
          r.fuelCost,
          r.maintenanceCost,
          r.operationalCost,
          r.revenue,
          r.roi,
        ].join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'analytics_report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportPDF = () => {
    if (!reports.length) return;
    exportToPDF({
      title: 'Analytics Report',
      filename: 'analytics_report.pdf',
      orientation: 'landscape',
      headers: [
        'Vehicle',
        'Total Distance',
        'Fuel Efficiency',
        'Fuel Cost',
        'Maint. Cost',
        'Fuel + Maint.',
        'Revenue',
        'ROI',
      ],
      data: reports.map((r) => [
        r.registration,
        String(r.totalDistance || 0),
        String(r.fuelEfficiency || 0),
        `₹${r.fuelCost || 0}`,
        `₹${r.maintenanceCost || 0}`,
        `₹${r.operationalCost || 0}`,
        `₹${r.revenue || 0}`,
        r.roi === null ? '—' : `${r.roi.toFixed(1)}%`,
      ]),
    });
  };

  const summary = [
    {
      label: 'Fuel efficiency',
      value: dashboard ? `${dashboard.fuelEfficiency.toFixed(1)} km/l` : 'Unavailable',
      loading: dashLoading,
    },
    {
      label: 'Vehicles on trips',
      value: dashboard ? `${dashboard.fleetUtilization.toFixed(0)}%` : 'Unavailable',
      loading: dashLoading,
    },
    {
      label: 'Fuel and maintenance cost',
      value: dashboard ? currency.format(dashboard.operationalCost) : 'Unavailable',
      loading: dashLoading,
    },
    {
      label: 'Average vehicle ROI',
      value: avgRoi === null ? 'Unavailable' : `${avgRoi.toFixed(1)}%`,
      loading: reportsLoading,
      detail: 'Based on recorded revenue, fuel, maintenance, and acquisition cost',
    },
  ];

  return (
    <>
      <Head>
        <title>Reports & Analytics | TransitOps</title>
      </Head>

      <div className="space-y-6">
        <PageHeader
          title="Reports & Analytics"
          description="Review recorded fleet costs, fuel efficiency, and vehicle returns."
        >
          <PageActions>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" className="h-10" disabled={!reports.length} />}
              >
                <Download aria-hidden="true" /> Export report
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleExportCSV}>Export as CSV</DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportPDF}>Export as PDF</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </PageActions>
        </PageHeader>

        {(reportError || metricsError) && (
          <RequestError
            message="Could not load all analytics data."
            retry={() => void Promise.all([refreshReports(), refreshMetrics()])}
          />
        )}

        <section
          aria-labelledby="analytics-summary"
          className="overflow-hidden rounded-xl border bg-card"
        >
          <h2 id="analytics-summary" className="border-b px-4 py-4 font-semibold sm:px-5">
            Fleet metrics
          </h2>
          <dl
            aria-busy={dashLoading || reportsLoading}
            className="grid grid-cols-2 gap-px bg-border lg:grid-cols-4"
          >
            {summary.map(({ label, value, loading, detail }) => (
              <div key={label} className="min-w-0 bg-card px-4 py-3 sm:px-5">
                <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
                <dd className="mt-1">
                  {loading ? (
                    <Skeleton className="h-6 w-16" />
                  ) : (
                    <span className="text-lg font-semibold break-words tabular-nums">{value}</span>
                  )}
                  {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <FinanceTrend period="months" />

          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Highest vehicle costs</h2>
              </CardTitle>
              <CardDescription>Ranked by recorded fuel and maintenance cost.</CardDescription>
            </CardHeader>
            <CardContent>
              {reportsLoading ? (
                <p role="status" className="text-sm text-muted-foreground">
                  Loading vehicle costs…
                </p>
              ) : topCostliestVehicles.length ? (
                <ol className="divide-y">
                  {topCostliestVehicles.map((vehicle) => (
                    <li
                      key={vehicle.id}
                      className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3 text-sm"
                    >
                      <span className="font-medium">{vehicle.registration}</span>
                      <span className="text-muted-foreground tabular-nums">
                        {currency.format(vehicle.operationalCost)}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {reportError
                    ? 'Vehicle costs are unavailable.'
                    : 'No vehicle costs recorded yet.'}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
