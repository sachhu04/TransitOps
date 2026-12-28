import { RequestError } from '@/components/ui/request-error';
import { useSessionUser } from '@/components/auth/SessionGate';
import { fetchJson } from '@/lib/api-client';
import React, { useState, useMemo } from 'react';
import Head from 'next/head';
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  ColumnDef,
  SortingState,
} from '@tanstack/react-table';
import {
  Plus,
  Search,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  MoreHorizontal,
  Pencil,
  Trash2,
  Download,
} from 'lucide-react';
import useSWR, { useSWRConfig } from 'swr';
import { exportToPDF } from '@/utils/pdfExport';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuGroup,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuPortal,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';

export type Vehicle = {
  id: string;
  registration: string;
  make: string;
  model: string;
  year: number;
  type: string;
  status: 'AVAILABLE' | 'ON_TRIP' | 'IN_SHOP' | 'RETIRED';
  mileage: number;
  capacity: number;
  acquisitionCost: number;
  region: string;
  healthScore: number;
};

export default function Fleet() {
  const { mutate } = useSWRConfig();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const user = useSessionUser();
  const canManageVehicles = user.role === 'ADMIN' || user.role === 'FLEET_MANAGER';

  const {
    data: vehicles,
    mutate: mutateVehicles,
    isLoading,
    error: vehicleError,
  } = useSWR<Vehicle[]>('/api/vehicles', fetchJson);

  const [isVehicleDialogOpen, setIsVehicleDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);

  const [formData, setFormData] = useState<Partial<Vehicle>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const handleOpenAddDialog = () => {
    setSelectedVehicle(null);
    setFormData({
      registration: '',
      make: '',
      model: '',
      year: 2024,
      type: '',
      status: 'AVAILABLE',
      mileage: 0,
      capacity: 0,
      acquisitionCost: 0,
      region: '',
    });
    setFormError('');
    setIsVehicleDialogOpen(true);
  };

  const handleOpenEditDialog = (vehicle: Vehicle) => {
    setSelectedVehicle(vehicle);
    setFormData(vehicle);
    setFormError('');
    setIsVehicleDialogOpen(true);
  };

  const handleOpenDeleteDialog = (vehicle: Vehicle) => {
    setSelectedVehicle(vehicle);
    setIsDeleteDialogOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError('');

    const method = selectedVehicle ? 'PUT' : 'POST';
    const url = selectedVehicle ? `/api/vehicles/${selectedVehicle.id}` : '/api/vehicles';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Failed to save vehicle');
      }

      toast.success(`Vehicle ${selectedVehicle ? 'updated' : 'added'} successfully`);
      setIsVehicleDialogOpen(false);
      mutateVehicles();
      mutate('/api/dashboard');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      setFormError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleArchive = async () => {
    if (!selectedVehicle) return;
    try {
      const res = await fetch(`/api/vehicles/${selectedVehicle.id}`, {
        method: 'PATCH',
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Failed to archive vehicle');
      }

      toast.success('Vehicle archived successfully');
      setIsDeleteDialogOpen(false);
      mutateVehicles();
      mutate('/api/dashboard');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const handleStatusChange = async (vehicleId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/vehicles/${vehicleId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Failed to update status');
      }

      toast.success('Status updated');
      mutateVehicles();
      mutate('/api/dashboard');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const columns = useMemo<ColumnDef<Vehicle>[]>(() => {
    const cols: ColumnDef<Vehicle>[] = [
      {
        accessorKey: 'registration',
        header: 'Registration',
        cell: ({ row }) => (
          <div className="font-medium text-primary">{row.getValue('registration')}</div>
        ),
      },
      {
        id: 'make',
        accessorFn: ({ make, model }) => `${make} ${model}`,
        header: 'Make & Model',
        cell: ({ row }) => (
          <div>
            {row.original.make} {row.original.model}
          </div>
        ),
      },
      {
        accessorKey: 'type',
        header: 'Type',
      },
      {
        accessorKey: 'region',
        header: 'State',
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = row.getValue('status') as string;
          return (
            <Badge
              variant="secondary"
              className={
                status === 'AVAILABLE'
                  ? 'bg-success/10 text-success hover:bg-success/20'
                  : status === 'ON_TRIP'
                    ? 'bg-info/10 text-info hover:bg-info/20'
                    : status === 'IN_SHOP'
                      ? 'bg-warning/10 text-warning hover:bg-warning/20'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }
            >
              {status}
            </Badge>
          );
        },
      },
      {
        accessorKey: 'mileage',
        header: 'Odometer',
        cell: ({ row }) => (
          <div>{((row.getValue('mileage') as number) || 0).toLocaleString()} km</div>
        ),
      },
      {
        accessorKey: 'capacity',
        header: 'Capacity',
        cell: ({ row }) => (
          <div>{((row.getValue('capacity') as number) || 0).toLocaleString()} kg</div>
        ),
      },
      {
        accessorKey: 'acquisitionCost',
        header: 'Acquisition Cost',
        cell: ({ row }) => (
          <div>
            {new Intl.NumberFormat('en-IN', {
              style: 'currency',
              currency: 'INR',
              maximumFractionDigits: 0,
            }).format((row.getValue('acquisitionCost') as number) || 0)}
          </div>
        ),
      },
    ];

    if (canManageVehicles) {
      cols.push({
        id: 'actions',
        enableHiding: false,
        cell: ({ row }) => {
          const vehicle = row.original;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" className="h-8 w-8 p-0" />}>
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => handleOpenEditDialog(vehicle)}>
                    <Pencil className="mr-2 h-4 w-4" /> Edit Details
                  </DropdownMenuItem>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger disabled={vehicle.status === 'ON_TRIP'}>
                      Change Status
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                      <DropdownMenuSubContent>
                        <DropdownMenuItem
                          onClick={() => handleStatusChange(vehicle.id, 'AVAILABLE')}
                        >
                          AVAILABLE
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleStatusChange(vehicle.id, 'IN_SHOP')}>
                          IN_SHOP
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleStatusChange(vehicle.id, 'RETIRED')}>
                          RETIRED
                        </DropdownMenuItem>
                      </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                  </DropdownMenuSub>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => handleOpenDeleteDialog(vehicle)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" /> Archive Vehicle
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      });
    }

    return cols;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManageVehicles]);

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: Array.isArray(vehicles) ? vehicles : [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    state: {
      sorting,
      globalFilter,
    },
    onGlobalFilterChange: setGlobalFilter,
    initialState: {
      pagination: {
        pageSize: 10,
      },
    },
  });

  const handleExportPDF = () => {
    if (!vehicles || vehicles.length === 0) return;
    exportToPDF({
      title: 'Fleet Registry',
      filename: 'fleet_registry.pdf',
      headers: ['Registration', 'Make & Model', 'Type', 'State', 'Status'],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data: vehicles.map((v: any) => [
        v.registration,
        `${v.make} ${v.model}`,
        v.type,
        v.region,
        v.status,
      ]),
    });
  };

  return (
    <>
      <Head>
        <title>Fleet | TransitOps</title>
      </Head>

      <div className="flex-1 space-y-8 p-1 sm:p-4">
        {/* Classy Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-border/60">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-bold tracking-tight">Vehicle Registry</h1>
            <p className="text-sm text-muted-foreground">Manage and track your entire fleet.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleExportPDF} disabled={!vehicles?.length}>
              <Download className="mr-2 h-4 w-4" /> Export PDF
            </Button>
            {canManageVehicles && (
              <Button onClick={handleOpenAddDialog}>
                <Plus className="mr-2 h-4 w-4" /> Add Vehicle
              </Button>
            )}
          </div>
        </div>

        <Card className="p-0 border-0 shadow-sm sm:border sm:p-1 overflow-hidden bg-card">
          <div className="p-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-border">
            <div className="w-full space-y-1.5 sm:max-w-sm">
              <Label htmlFor="vehicle-search">Search vehicles</Label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
                />
                <Input
                  id="vehicle-search"
                  type="search"
                  placeholder="Registration, make, model, or state"
                  value={globalFilter ?? ''}
                  onChange={(e) => setGlobalFilter(e.target.value)}
                  className="pl-9 bg-muted/50"
                />
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" className="ml-auto w-full sm:w-auto" />}
              >
                <SlidersHorizontal className="mr-2 h-4 w-4" />
                Columns
                <ChevronDown className="ml-2 h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {table
                  .getAllColumns()
                  .filter((column) => column.getCanHide())
                  .map((column) => {
                    return (
                      <DropdownMenuCheckboxItem
                        key={column.id}
                        className="capitalize"
                        checked={column.getIsVisible()}
                        onCheckedChange={(value) => column.toggleVisibility(!!value)}
                      >
                        {column.id}
                      </DropdownMenuCheckboxItem>
                    );
                  })}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="min-w-0">
            <Table aria-label="Vehicle registry">
              <TableHeader className="bg-muted/50">
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      const sort = header.column.getIsSorted();
                      const label = header.isPlaceholder
                        ? null
                        : flexRender(header.column.columnDef.header, header.getContext());
                      const SortIcon =
                        sort === 'asc' ? ChevronUp : sort === 'desc' ? ChevronDown : ArrowUpDown;
                      return (
                        <TableHead
                          key={header.id}
                          scope="col"
                          aria-sort={
                            sort === 'asc'
                              ? 'ascending'
                              : sort === 'desc'
                                ? 'descending'
                                : undefined
                          }
                        >
                          {header.column.getCanSort() ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={header.column.getToggleSortingHandler()}
                              className="gap-1.5"
                            >
                              {label} <SortIcon aria-hidden="true" className="size-3.5" />
                            </Button>
                          ) : (
                            label
                          )}
                        </TableHead>
                      );
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {vehicleError ? (
                  <TableRow>
                    <TableCell colSpan={table.getVisibleLeafColumns().length}>
                      <RequestError
                        message="Could not load vehicles."
                        retry={() => void mutateVehicles()}
                      />
                    </TableCell>
                  </TableRow>
                ) : isLoading ? (
                  Array(5)
                    .fill(0)
                    .map((_, i) => (
                      <TableRow key={`skeleton-${i}`}>
                        {table.getVisibleFlatColumns().map((col) => (
                          <TableCell key={col.id} className="whitespace-nowrap">
                            <Skeleton className="h-5 w-full max-w-[100px]" />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                ) : table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      data-state={row.getIsSelected() && 'selected'}
                      className="hover:bg-muted/50 transition-colors"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} className="whitespace-nowrap">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={table.getVisibleLeafColumns().length}
                      className="h-24 text-center"
                    >
                      {globalFilter ? (
                        <div className="space-y-2 py-4">
                          <p>No vehicles match your search.</p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setGlobalFilter('')}
                          >
                            Clear search
                          </Button>
                        </div>
                      ) : (
                        'No vehicles have been added yet.'
                      )}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-end space-x-2 p-4 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              Next
            </Button>
          </div>
        </Card>
      </div>

      {/* Add / Edit Vehicle Dialog */}
      <Dialog open={isVehicleDialogOpen} onOpenChange={setIsVehicleDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>{selectedVehicle ? 'Edit Vehicle' : 'Add New Vehicle'}</DialogTitle>
            <DialogDescription>
              {selectedVehicle
                ? 'Update details for this vehicle in the fleet.'
                : 'Register a new vehicle into the system.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleFormSubmit} className="space-y-4 py-4">
            {formError && (
              <div className="p-3 bg-destructive/10 text-destructive text-sm rounded-md border border-destructive/20">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="registration">Registration No. (e.g., KA01AB4587)</Label>
                <Input
                  id="registration"
                  required
                  pattern="^[A-Za-z]{2}[0-9]{2}[A-Za-z]{1,2}[0-9]{4}$"
                  title="Indian Vehicle Registration (e.g., KA01AB4587)"
                  value={formData.registration || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, registration: e.target.value.toUpperCase() })
                  }
                  placeholder="KA01AB4587"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="type">Vehicle Type</Label>
                <Select
                  value={formData.type}
                  onValueChange={(val) => setFormData({ ...formData, type: val as string })}
                >
                  <SelectTrigger id="type">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Light Commercial">Light Commercial</SelectItem>
                    <SelectItem value="Medium Commercial">Medium Commercial</SelectItem>
                    <SelectItem value="Heavy Commercial">Heavy Commercial</SelectItem>
                    <SelectItem value="Passenger Commercial">Passenger Commercial</SelectItem>
                    <SelectItem value="Pickup">Pickup</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="make">Manufacturer (Make)</Label>
                <Input
                  id="make"
                  required
                  value={formData.make || ''}
                  onChange={(e) => setFormData({ ...formData, make: e.target.value })}
                  placeholder="e.g. Tata"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="model">Model</Label>
                <Input
                  id="model"
                  required
                  value={formData.model || ''}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                  placeholder="e.g. Ace Gold"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="capacity">Capacity (kg)</Label>
                <Input
                  id="capacity"
                  type="number"
                  required
                  value={formData.capacity || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, capacity: parseInt(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="mileage">Odometer (km)</Label>
                <Input
                  id="mileage"
                  type="number"
                  required
                  value={formData.mileage || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, mileage: parseInt(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="year">Year</Label>
                <Input
                  id="year"
                  type="number"
                  required
                  value={formData.year || ''}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      year: parseInt(e.target.value) || new Date().getFullYear(),
                    })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="acquisitionCost">Acquisition Cost (₹)</Label>
                <Input
                  id="acquisitionCost"
                  type="number"
                  required
                  value={formData.acquisitionCost || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, acquisitionCost: parseInt(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="region">Region (State)</Label>
                <Select
                  value={formData.region}
                  onValueChange={(val) => setFormData({ ...formData, region: val as string })}
                >
                  <SelectTrigger id="region">
                    <SelectValue placeholder="Select State" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Kerala">Kerala</SelectItem>
                    <SelectItem value="Tamil Nadu">Tamil Nadu</SelectItem>
                    <SelectItem value="Karnataka">Karnataka</SelectItem>
                    <SelectItem value="Maharashtra">Maharashtra</SelectItem>
                    <SelectItem value="Delhi">Delhi</SelectItem>
                    <SelectItem value="Gujarat">Gujarat</SelectItem>
                    <SelectItem value="Telangana">Telangana</SelectItem>
                    <SelectItem value="Andhra Pradesh">Andhra Pradesh</SelectItem>
                    <SelectItem value="Rajasthan">Rajasthan</SelectItem>
                    <SelectItem value="Uttar Pradesh">Uttar Pradesh</SelectItem>
                    <SelectItem value="West Bengal">West Bengal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsVehicleDialogOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : selectedVehicle ? 'Update Vehicle' : 'Add Vehicle'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Archive Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Vehicle?</AlertDialogTitle>
            <AlertDialogDescription>
              This will archive the vehicle {selectedVehicle?.registration}. It will no longer
              appear in active lists.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSubmitting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleArchive();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
