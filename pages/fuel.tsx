import { fetchJson } from '@/lib/api-client';
import React, { useState } from 'react';
import Head from 'next/head';
import { Plus, Download } from 'lucide-react';
import { exportToPDF } from '@/utils/pdfExport';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { RequestError } from '@/components/ui/request-error';
import useSWR, { useSWRConfig } from 'swr';
import { Skeleton } from '@/components/ui/skeleton';

type ExpenseRow = {
  id: string;
  tripId: string | null;
  trip: { id: string; status: string } | null;
  vehicle: { registration: string } | null;
  type: string;
  amount: number;
  date: string;
  notes: string | null;
};

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const itemsPerPage = 10;

function Pager({
  label,
  page,
  total,
  onChange,
}: {
  label: string;
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  if (total <= 1) return null;
  return (
    <nav aria-label={label} className="mt-4 flex flex-wrap items-center justify-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </Button>
      <span className="text-xs text-muted-foreground" role="status">
        Page {page} of {total}
      </span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={page === total}
        onClick={() => onChange(page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}

export default function FuelExpenses() {
  const { mutate } = useSWRConfig();
  const {
    data: fuelLogsData,
    isLoading: fuelLoading,
    error: fuelLoadError,
  } = useSWR('/api/fuel', fetchJson);
  const {
    data: expensesData,
    isLoading: expensesLoading,
    error: expensesLoadError,
  } = useSWR<ExpenseRow[]>('/api/expenses', fetchJson);
  const {
    data: maintenanceData,
    isLoading: maintLoading,
    error: maintenanceLoadError,
  } = useSWR('/api/maintenance', fetchJson);
  const { data: vehiclesData } = useSWR('/api/vehicles', fetchJson);
  const { data: tripsData } = useSWR('/api/trips?purpose=expense', fetchJson);
  const isLoading = fuelLoading || expensesLoading || maintLoading;

  const fuelLogs = Array.isArray(fuelLogsData) ? fuelLogsData : [];
  const expenses = Array.isArray(expensesData) ? expensesData : [];
  const maintenanceLogs = Array.isArray(maintenanceData) ? maintenanceData : [];
  const vehicles = Array.isArray(vehiclesData) ? vehiclesData : [];
  const trips = Array.isArray(tripsData) ? tripsData : [];

  const [fuelForm, setFuelForm] = useState({
    vehicleId: '',
    date: '',
    liters: '',
    cost: '',
    location: '',
  });
  const [expenseForm, setExpenseForm] = useState({
    tripId: '',
    vehicleId: '',
    type: '',
    amount: '',
    date: '',
    notes: '',
  });

  const [fuelOpen, setFuelOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [fuelPending, setFuelPending] = useState(false);
  const [expensePending, setExpensePending] = useState(false);
  const [fuelError, setFuelError] = useState('');
  const [expenseError, setExpenseError] = useState('');

  const [fuelPage, setFuelPage] = useState(1);
  const [expensePage, setExpensePage] = useState(1);
  const [standalonePage, setStandalonePage] = useState(1);

  const handleFuelSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (fuelPending) return;
    setFuelPending(true);
    setFuelError('');
    try {
      const res = await fetch('/api/fuel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fuelForm),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setFuelError(data?.message ?? 'Could not save the fuel log.');
        return;
      }
      await mutate('/api/fuel');
      setFuelPage(1);
      setFuelOpen(false);
      setFuelForm({ vehicleId: '', date: '', liters: '', cost: '', location: '' });
      toast.success('Fuel log saved');
    } catch {
      setFuelError('Could not save the fuel log. Check your connection and try again.');
    } finally {
      setFuelPending(false);
    }
  };

  const handleExpenseSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (expensePending) return;
    setExpensePending(true);
    setExpenseError('');
    try {
      const { tripId, vehicleId, ...details } = expenseForm;
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...details,
          tripId: tripId || undefined,
          vehicleId: vehicleId || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setExpenseError(data?.message ?? 'Could not save the expense.');
        return;
      }
      await mutate('/api/expenses');
      setExpensePage(1);
      setStandalonePage(1);
      setExpenseOpen(false);
      setExpenseForm({ tripId: '', vehicleId: '', type: '', amount: '', date: '', notes: '' });
      toast.success('Expense saved');
    } catch {
      setExpenseError('Could not save the expense. Check your connection and try again.');
    } finally {
      setExpensePending(false);
    }
  };

  const totalFuelCost = fuelLogs.reduce(
    (acc: number, log: { cost?: number }) => acc + (log.cost || 0),
    0
  );
  const totalMaintCost =
    maintenanceLogs.reduce((acc: number, log: { cost?: number }) => acc + (log.cost || 0), 0) +
    expenses
      .filter((e: { type: string }) => e.type === 'MAINTENANCE' || e.type === 'REPAIR')
      .reduce((acc: number, e: { amount: number }) => acc + e.amount, 0);

  const totalOpCost = totalFuelCost + totalMaintCost;

  // Group expenses by Trip
  const tripExpensesMap = expenses.reduce(
    (acc, exp) => {
      if (!exp.tripId) return acc;
      const tripId = exp.tripId;
      if (!acc[tripId]) {
        acc[tripId] = {
          tripId,
          tripName: exp.trip
            ? `TR${exp.trip.id.substring(exp.trip.id.length - 4).toUpperCase()}`
            : 'Unlinked',
          vehicle: exp.vehicle ? exp.vehicle.registration : '-',
          toll: 0,
          other: 0,
          maint: 0,
          status: exp.trip ? exp.trip.status : '-',
        };
      }
      if (exp.type === 'TOLL') acc[tripId].toll += exp.amount;
      else if (exp.type === 'MAINTENANCE' || exp.type === 'REPAIR') acc[tripId].maint += exp.amount;
      else acc[tripId].other += exp.amount;
      return acc;
    },
    {} as Record<
      string,
      {
        tripId: string;
        tripName: string;
        vehicle: string;
        toll: number;
        other: number;
        maint: number;
        status: string;
      }
    >
  );

  const tripExpenses = Object.values(tripExpensesMap);
  const standaloneExpenses = expenses.filter(({ tripId }) => !tripId);

  const handleExportPDF = () => {
    if (!fuelLogs || fuelLogs.length === 0) return;
    exportToPDF({
      title: 'Fuel Logs',
      filename: 'fuel_logs.pdf',
      headers: ['Vehicle', 'Date', 'Liters', 'Cost', 'Location'],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data: fuelLogs.map((log: any) => [
        log.vehicle?.registration || log.vehicleId,
        new Date(log.date).toLocaleString(),
        String(log.liters),
        `₹${log.cost}`,
        log.location,
      ]),
    });
  };

  return (
    <>
      <Head>
        <title>Fuel & Expenses | TransitOps</title>
      </Head>

      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Fuel & Expenses</h1>
            <p className="text-muted-foreground">Financial overview of fleet operations.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleExportPDF} disabled={!fuelLogs.length}>
              <Download className="mr-2 h-4 w-4" /> Export PDF
            </Button>

            <Dialog
              open={fuelOpen}
              onOpenChange={(open) => {
                if (!fuelPending) {
                  setFuelOpen(open);
                  if (open) setFuelError('');
                }
              }}
            >
              <DialogTrigger render={<Button variant="default" />}>
                <Plus className="mr-2 h-4 w-4" /> Log Fuel
              </DialogTrigger>
              <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Log Fuel</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleFuelSubmit} className="space-y-4">
                  {fuelError && (
                    <p role="alert" className="text-sm text-destructive">
                      {fuelError}
                    </p>
                  )}
                  <div className="grid gap-2">
                    <Label htmlFor="vehicleId">Vehicle</Label>
                    <Select
                      value={fuelForm.vehicleId}
                      onValueChange={(val) => val && setFuelForm({ ...fuelForm, vehicleId: val })}
                      required
                    >
                      <SelectTrigger id="vehicleId">
                        <SelectValue placeholder="Select vehicle" />
                      </SelectTrigger>
                      <SelectContent>
                        {vehicles.map((v: { id: string; registration: string }) => (
                          <SelectItem key={v.id} value={v.id}>
                            {v.registration}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="date">Date</Label>
                    <Input
                      id="date"
                      type="date"
                      value={fuelForm.date}
                      onChange={(e) => setFuelForm({ ...fuelForm, date: e.target.value })}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="liters">Liters</Label>
                      <Input
                        id="liters"
                        type="number"
                        min="0"
                        step="0.1"
                        value={fuelForm.liters}
                        onChange={(e) => setFuelForm({ ...fuelForm, liters: e.target.value })}
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="cost">Total Cost (₹)</Label>
                      <Input
                        id="cost"
                        type="number"
                        min="0"
                        step="0.01"
                        value={fuelForm.cost}
                        onChange={(e) => setFuelForm({ ...fuelForm, cost: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="location">Location</Label>
                    <Input
                      id="location"
                      value={fuelForm.location}
                      onChange={(e) => setFuelForm({ ...fuelForm, location: e.target.value })}
                      required
                    />
                  </div>
                  <DialogFooter>
                    <DialogClose render={<Button variant="outline" type="button" />}>
                      Cancel
                    </DialogClose>
                    <Button type="submit" disabled={fuelPending}>
                      {fuelPending ? 'Saving…' : 'Save fuel log'}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            <Dialog
              open={expenseOpen}
              onOpenChange={(open) => {
                if (!expensePending) {
                  setExpenseOpen(open);
                  if (open) setExpenseError('');
                }
              }}
            >
              <DialogTrigger render={<Button variant="outline" />}>
                <Plus className="mr-2 h-4 w-4" /> Add Expense
              </DialogTrigger>
              <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Add Expense</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleExpenseSubmit} className="space-y-4">
                  {expenseError && (
                    <p role="alert" className="text-sm text-destructive">
                      {expenseError}
                    </p>
                  )}
                  <div className="grid gap-2">
                    <Label htmlFor="tripId">Trip (Optional)</Label>
                    <Select
                      value={expenseForm.tripId}
                      onValueChange={(val) =>
                        val && setExpenseForm({ ...expenseForm, tripId: val === 'none' ? '' : val })
                      }
                    >
                      <SelectTrigger id="tripId">
                        <SelectValue placeholder="Select trip" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {trips.map((t: { id: string; source: string; destination: string }) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.source} to {t.destination}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="expenseVehicleId">Vehicle (Optional)</Label>
                    <Select
                      value={expenseForm.vehicleId}
                      onValueChange={(val) =>
                        val &&
                        setExpenseForm({ ...expenseForm, vehicleId: val === 'none' ? '' : val })
                      }
                    >
                      <SelectTrigger id="expenseVehicleId">
                        <SelectValue placeholder="Select vehicle" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        {vehicles.map((v: { id: string; registration: string }) => (
                          <SelectItem key={v.id} value={v.id}>
                            {v.registration}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="type">Expense Type</Label>
                    <Select
                      value={expenseForm.type}
                      onValueChange={(val) => val && setExpenseForm({ ...expenseForm, type: val })}
                      required
                    >
                      <SelectTrigger id="type">
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="TOLL">Toll</SelectItem>
                        <SelectItem value="PARKING">Parking</SelectItem>
                        <SelectItem value="MAINTENANCE">Maintenance</SelectItem>
                        <SelectItem value="REPAIR">Repair</SelectItem>
                        <SelectItem value="ALLOWANCE">Allowance</SelectItem>
                        <SelectItem value="OTHER">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="amount">Amount (₹)</Label>
                      <Input
                        id="amount"
                        type="number"
                        min="0"
                        step="0.01"
                        value={expenseForm.amount}
                        onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="expDate">Date</Label>
                      <Input
                        id="expDate"
                        type="date"
                        value={expenseForm.date}
                        onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="notes">Notes</Label>
                    <Input
                      id="notes"
                      value={expenseForm.notes}
                      onChange={(e) => setExpenseForm({ ...expenseForm, notes: e.target.value })}
                    />
                  </div>
                  <DialogFooter>
                    <DialogClose render={<Button variant="outline" type="button" />}>
                      Cancel
                    </DialogClose>
                    <Button type="submit" disabled={expensePending}>
                      {expensePending ? 'Saving…' : 'Save expense'}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="font-semibold">Fuel logs</CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              tabIndex={0}
              role="region"
              aria-label="Fuel logs table"
            >
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground uppercase bg-muted/50">
                  <tr>
                    <th scope="col" className="px-4 py-3 rounded-tl-lg">
                      Vehicle
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Date
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Liters
                    </th>
                    <th scope="col" className="px-4 py-3 rounded-tr-lg">
                      Fuel cost (₹)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {fuelLoadError ? (
                    <tr>
                      <td colSpan={4} className="p-3">
                        <RequestError
                          message="Could not load fuel logs."
                          retry={() => void mutate('/api/fuel')}
                        />
                      </td>
                    </tr>
                  ) : fuelLoading ? (
                    Array(5)
                      .fill(0)
                      .map((_, i) => (
                        <tr key={`skel-fuel-${i}`} className="border-b border-border">
                          <td className="px-4 py-3">
                            <Skeleton className="h-4 w-24" />
                          </td>
                          <td className="px-4 py-3">
                            <Skeleton className="h-4 w-32" />
                          </td>
                          <td className="px-4 py-3">
                            <Skeleton className="h-4 w-16" />
                          </td>
                          <td className="px-4 py-3">
                            <Skeleton className="h-4 w-20" />
                          </td>
                        </tr>
                      ))
                  ) : fuelLogs.length > 0 ? (
                    fuelLogs
                      .slice((fuelPage - 1) * itemsPerPage, fuelPage * itemsPerPage)
                      .map(
                        (log: {
                          id: string;
                          vehicle?: { registration: string };
                          vehicleId: string;
                          date: string;
                          liters: number;
                          cost: number;
                        }) => (
                          <tr
                            key={log.id}
                            className="border-b border-border hover:bg-muted/30 transition-colors"
                          >
                            <td className="px-4 py-3 font-medium text-primary">
                              {log.vehicle?.registration || log.vehicleId}
                            </td>
                            <td className="px-4 py-3">
                              {new Date(log.date).toLocaleDateString('en-IN', {
                                timeZone: 'Asia/Kolkata',
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </td>
                            <td className="px-4 py-3">{log.liters} L</td>
                            <td className="px-4 py-3 font-medium">
                              {log.cost.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        )
                      )
                  ) : (
                    <tr>
                      <td colSpan={4} className="text-center py-4 text-muted-foreground">
                        No fuel logs found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pager
              label="Fuel log pages"
              page={fuelPage}
              total={Math.ceil(fuelLogs.length / itemsPerPage)}
              onChange={setFuelPage}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-semibold">Expenses by trip</CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              tabIndex={0}
              role="region"
              aria-label="Expenses by trip table"
            >
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground uppercase bg-muted/50">
                  <tr>
                    <th scope="col" className="px-4 py-3 rounded-tl-lg">
                      Trip
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Vehicle
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Toll
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Other
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Maint. (Linked)
                    </th>
                    <th scope="col" className="px-4 py-3 rounded-tr-lg">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {expensesLoadError ? (
                    <tr>
                      <td colSpan={6} className="p-3">
                        <RequestError
                          message="Could not load expenses."
                          retry={() => void mutate('/api/expenses')}
                        />
                      </td>
                    </tr>
                  ) : expensesLoading ? (
                    Array(5)
                      .fill(0)
                      .map((_, i) => (
                        <tr key={`skel-exp-${i}`} className="border-b border-border">
                          <td className="px-4 py-3">
                            <Skeleton className="h-4 w-20" />
                          </td>
                          <td className="px-4 py-3">
                            <Skeleton className="h-4 w-24" />
                          </td>
                          <td className="px-4 py-3">
                            <Skeleton className="h-4 w-16" />
                          </td>
                          <td className="px-4 py-3">
                            <Skeleton className="h-4 w-16" />
                          </td>
                          <td className="px-4 py-3">
                            <Skeleton className="h-4 w-16" />
                          </td>
                          <td className="px-4 py-3">
                            <Skeleton className="h-4 w-20" />
                          </td>
                        </tr>
                      ))
                  ) : tripExpenses.length > 0 ? (
                    tripExpenses
                      .slice((expensePage - 1) * itemsPerPage, expensePage * itemsPerPage)
                      .map((exp) => {
                        const total = exp.toll + exp.other + exp.maint;
                        return (
                          <tr
                            key={exp.tripId}
                            className="border-b border-border hover:bg-muted/30 transition-colors"
                          >
                            <td className="px-4 py-3 font-medium">{exp.tripName}</td>
                            <td className="px-4 py-3 text-primary">{exp.vehicle}</td>
                            <td className="px-4 py-3">{exp.toll.toLocaleString('en-IN')}</td>
                            <td className="px-4 py-3">{exp.other.toLocaleString('en-IN')}</td>
                            <td className="px-4 py-3">{exp.maint.toLocaleString('en-IN')}</td>
                            <td className="px-4 py-3 font-medium">
                              {total.toLocaleString('en-IN')}
                              <span className="ml-2 text-xs text-muted-foreground capitalize">
                                {exp.status ? exp.status.toLowerCase() : ''}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                  ) : (
                    <tr>
                      <td colSpan={6} className="text-center py-4 text-muted-foreground">
                        No expenses linked to a trip.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pager
              label="Trip expense pages"
              page={expensePage}
              total={Math.ceil(tripExpenses.length / itemsPerPage)}
              onChange={setExpensePage}
            />
          </CardContent>
        </Card>

        {standaloneExpenses.length > 0 && (
          <section aria-labelledby="standalone-costs" className="rounded-xl border bg-card">
            <h2 id="standalone-costs" className="border-b px-4 py-4 font-semibold">
              Expenses without a trip
            </h2>
            <ul className="divide-y">
              {standaloneExpenses
                .slice((standalonePage - 1) * itemsPerPage, standalonePage * itemsPerPage)
                .map((expense) => (
                  <li
                    key={expense.id}
                    className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      <p className="font-medium capitalize">
                        {expense.type.toLowerCase()}
                        {expense.vehicle ? ` · ${expense.vehicle.registration}` : ''}
                      </p>
                      <time dateTime={expense.date} className="text-xs text-muted-foreground">
                        {new Date(expense.date).toLocaleDateString('en-IN', {
                          timeZone: 'UTC',
                          dateStyle: 'medium',
                        })}
                      </time>
                      {expense.notes && (
                        <p className="mt-1 text-xs text-muted-foreground">{expense.notes}</p>
                      )}
                    </div>
                    <span className="font-medium tabular-nums">
                      {rupees.format(expense.amount)}
                    </span>
                  </li>
                ))}
            </ul>
            <div className="px-4 has-[nav]:pb-4">
              <Pager
                label="Expenses without a trip pages"
                page={standalonePage}
                total={Math.ceil(standaloneExpenses.length / itemsPerPage)}
                onChange={setStandalonePage}
              />
            </div>
          </section>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Fuel and maintenance subtotal</CardTitle>
          </CardHeader>
          <CardContent>
            {fuelLoadError || expensesLoadError || maintenanceLoadError ? (
              <RequestError
                message="Could not load all records for this subtotal."
                retry={() =>
                  void Promise.all([
                    mutate('/api/fuel'),
                    mutate('/api/expenses'),
                    mutate('/api/maintenance'),
                  ])
                }
              />
            ) : isLoading ? (
              <Skeleton className="h-7 w-32" />
            ) : (
              <p className="text-xl font-semibold tabular-nums">{rupees.format(totalOpCost)}</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
