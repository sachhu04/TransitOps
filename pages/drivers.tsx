import { RequestError } from '@/components/ui/request-error';
import type { DashboardMetrics, DriverRecord } from '@/lib/operations-types';
import { useSessionUser } from '@/components/auth/SessionGate';
import { fetchJson } from '@/lib/api-client';
import React, { useState } from 'react';
import Head from 'next/head';
import { Plus, Search, MoreVertical, ShieldAlert, Download } from 'lucide-react';
import useSWR from 'swr';
import { exportToPDF } from '@/utils/pdfExport';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';

const driverStatuses = {
  ALL: 'All statuses',
  AVAILABLE: 'Available',
  ON_TRIP: 'On trip',
  OFF_DUTY: 'Off duty',
  SUSPENDED: 'Suspended',
};

const driverSortOptions = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  name: 'Name',
  safetyScore: 'Safety score',
  licenseExpiry: 'License expiry',
  status: 'Status',
};

export default function Drivers() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const user = useSessionUser();

  const canAddDriver = user?.role === 'ADMIN' || user?.role === 'FLEET_MANAGER';
  const canEditDriver =
    user?.role === 'ADMIN' || user?.role === 'FLEET_MANAGER' || user?.role === 'SAFETY_OFFICER';

  const queryUrl = `/api/drivers?search=${encodeURIComponent(search)}&status=${statusFilter}&sort=${sortBy}`;
  const { data: drivers, mutate, error, isLoading } = useSWR<DriverRecord[]>(queryUrl, fetchJson);
  const { data: dashboardData, isLoading: dashLoading } = useSWR<DashboardMetrics>(
    '/api/dashboard',
    fetchJson
  );
  const displayDrivers = Array.isArray(drivers) ? drivers : [];

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selectedDriver, setSelectedDriver] = useState<any>(null);
  const [formData, setFormData] = useState({
    name: '',
    licenseNumber: '',
    licenseCategory: '',
    licenseExpiry: '',
    contactNumber: '',
    safetyScore: 100,
    status: 'AVAILABLE',
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleOpenEdit = (driver: any) => {
    let parsedAvatar = { contact: '', category: '' };
    try {
      if (driver.avatar) parsedAvatar = JSON.parse(driver.avatar);
      // eslint-disable-next-line unused-imports/no-unused-vars
    } catch (e) {}

    setFormData({
      name: driver.name,
      licenseNumber: driver.licenseNumber,
      licenseCategory: parsedAvatar.category || '',
      licenseExpiry: new Date(driver.licenseExpiry).toISOString().split('T')[0],
      contactNumber: parsedAvatar.contact || '',
      safetyScore: driver.safetyScore,
      status: driver.status,
    });
    setSelectedDriver(driver);
    setIsEditOpen(true);
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleOpenView = (driver: any) => {
    setSelectedDriver(driver);
    setIsViewOpen(true);
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleOpenDelete = (driver: any) => {
    setSelectedDriver(driver);
    setIsDeleteOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = isEditOpen ? `/api/drivers/${selectedDriver.id}` : `/api/drivers`;
    const method = isEditOpen ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to save driver');

      toast.success(isEditOpen ? 'Driver updated' : 'Driver added');
      mutate();
      setIsAddOpen(false);
      setIsEditOpen(false);
      setFormData({
        name: '',
        licenseNumber: '',
        licenseCategory: '',
        licenseExpiry: '',
        contactNumber: '',
        safetyScore: 100,
        status: 'AVAILABLE',
      });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleArchive = async () => {
    if (!selectedDriver) return;
    try {
      const res = await fetch(`/api/drivers/${selectedDriver.id}`, {
        method: 'PATCH',
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to archive driver');

      toast.success('Driver archived');
      mutate();
      setIsDeleteOpen(false);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const isLicenseExpired = (expiryStr: string) => {
    return new Date(expiryStr) < new Date();
  };

  const handleExportPDF = () => {
    if (!drivers || drivers.length === 0) return;
    exportToPDF({
      title: 'Driver Directory',
      filename: 'driver_directory.pdf',
      orientation: 'landscape',
      headers: ['Name', 'Contact', 'License No.', 'Category', 'Safety Score', 'Status'],
      data: drivers.map((d) => [
        d.name,
        d.contactNumber ?? '',
        d.licenseNumber,
        d.licenseCategory ?? '',
        String(d.safetyScore),
        d.status,
      ]),
    });
  };

  const bentoCardStyle =
    'group hover:border-border/80 transition-all duration-300 hover:shadow-md flex flex-col';

  return (
    <>
      <Head>
        <title>Drivers | TransitOps</title>
      </Head>

      <div className="flex-1 space-y-8 p-1 sm:p-4">
        {/* Classy Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-border/60">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-bold tracking-tight">Driver Directory</h1>
            <p className="text-sm text-muted-foreground">
              Manage your driving staff and monitor safety scores.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleExportPDF}>
              <Download className="mr-2 h-4 w-4" /> Export PDF
            </Button>
            {canAddDriver && (
              <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogTrigger
                  render={
                    <Button
                      onClick={() =>
                        setFormData({
                          name: '',
                          licenseNumber: '',
                          licenseCategory: '',
                          licenseExpiry: '',
                          contactNumber: '',
                          safetyScore: 100,
                          status: 'AVAILABLE',
                        })
                      }
                    />
                  }
                >
                  <Plus className="size-4" aria-hidden="true" /> Add Driver
                </DialogTrigger>
                <DialogContent>
                  <form onSubmit={handleSave}>
                    <DialogHeader>
                      <DialogTitle>Add New Driver</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-1 gap-4 min-[380px]:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor="new-driver-name">Full Name</Label>
                          <Input
                            id="new-driver-name"
                            required
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="new-driver-contact">Contact Number</Label>
                          <Input
                            id="new-driver-contact"
                            type="tel"
                            required
                            placeholder="+91XXXXXXXXXX"
                            value={formData.contactNumber}
                            onChange={(e) =>
                              setFormData({ ...formData, contactNumber: e.target.value })
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="new-driver-license">License Number</Label>
                          <Input
                            id="new-driver-license"
                            required
                            placeholder="MH1420210009823"
                            value={formData.licenseNumber}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                licenseNumber: e.target.value.toUpperCase(),
                              })
                            }
                            pattern="^[A-Za-z]{2}[0-9]{2} ?[0-9]{11}$"
                            title="Indian Driving License (e.g. MH1420210009823)"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="new-driver-category">License Category</Label>
                          <Input
                            id="new-driver-category"
                            required
                            placeholder="LMV, HMV"
                            value={formData.licenseCategory}
                            onChange={(e) =>
                              setFormData({ ...formData, licenseCategory: e.target.value })
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="new-driver-expiry">License Expiry</Label>
                          <Input
                            id="new-driver-expiry"
                            type="date"
                            required
                            value={formData.licenseExpiry}
                            onChange={(e) =>
                              setFormData({ ...formData, licenseExpiry: e.target.value })
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="new-driver-safety">Safety Score</Label>
                          <Input
                            id="new-driver-safety"
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            value={formData.safetyScore}
                            onChange={(e) =>
                              setFormData({ ...formData, safetyScore: parseFloat(e.target.value) })
                            }
                          />
                        </div>
                        <div className="space-y-2 min-[380px]:col-span-2">
                          <Label htmlFor="new-driver-status">Status</Label>
                          <Select
                            items={driverStatuses}
                            value={formData.status}
                            onValueChange={(v) => setFormData({ ...formData, status: v as string })}
                          >
                            <SelectTrigger id="new-driver-status" className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="AVAILABLE">Available</SelectItem>
                              <SelectItem value="OFF_DUTY">Off duty</SelectItem>
                              <SelectItem value="SUSPENDED">Suspended</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="submit">Save</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-5">
          <Card className={bentoCardStyle}>
            <CardHeader className="pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Drivers
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight">
                {dashLoading ? <Skeleton className="h-8 w-12" /> : dashboardData?.totalDrivers || 0}
              </div>
            </CardContent>
          </Card>
          <Card className={bentoCardStyle}>
            <CardHeader className="pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Available</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-success">
                {dashLoading ? (
                  <Skeleton className="h-8 w-12" />
                ) : (
                  dashboardData?.availableDrivers || 0
                )}
              </div>
            </CardContent>
          </Card>
          <Card className={bentoCardStyle}>
            <CardHeader className="pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">On Trip</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-info">
                {dashLoading ? (
                  <Skeleton className="h-8 w-12" />
                ) : (
                  dashboardData?.driversOnDuty || 0
                )}
              </div>
            </CardContent>
          </Card>
          <Card className={bentoCardStyle}>
            <CardHeader className="pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Off Duty</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-muted-foreground">
                {dashLoading ? (
                  <Skeleton className="h-8 w-12" />
                ) : (
                  dashboardData?.offDutyDrivers || 0
                )}
              </div>
            </CardContent>
          </Card>
          <Card className={bentoCardStyle}>
            <CardHeader className="pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Suspended</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-destructive">
                {dashLoading ? (
                  <Skeleton className="h-8 w-12" />
                ) : (
                  dashboardData?.suspendedDrivers || 0
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,10rem)_minmax(0,10rem)]">
          <div className="space-y-1.5">
            <Label htmlFor="driver-search">Search drivers</Label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="driver-search"
                type="search"
                placeholder="Name or license number"
                className="bg-card pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="driver-status">Status</Label>
            <Select
              items={driverStatuses}
              value={statusFilter}
              onValueChange={(value) => {
                if (value) setStatusFilter(value);
              }}
            >
              <SelectTrigger id="driver-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(driverStatuses).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="driver-sort">Sort by</Label>
            <Select
              items={driverSortOptions}
              value={sortBy}
              onValueChange={(value) => {
                if (value) setSortBy(value);
              }}
            >
              <SelectTrigger id="driver-sort" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(driverSortOptions).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {error ? (
            <RequestError message="Could not load drivers." retry={() => void mutate()} />
          ) : isLoading ? (
            Array(6)
              .fill(0)
              .map((_, i) => (
                <Card key={`skel-${i}`} className="overflow-hidden">
                  <CardContent className="p-0">
                    <div className="p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-4">
                          <Skeleton className="h-12 w-12 rounded-full" />
                          <div className="space-y-2">
                            <Skeleton className="h-5 w-32" />
                            <Skeleton className="h-4 w-24" />
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        {Array(4)
                          .fill(0)
                          .map((_, j) => (
                            <div key={`skel-metric-${j}`} className="space-y-1">
                              <Skeleton className="h-3 w-16" />
                              <Skeleton className="h-5 w-12" />
                            </div>
                          ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
          ) : displayDrivers.length === 0 ? (
            <div className="col-span-full text-center text-muted-foreground py-8">
              <p>
                {search || statusFilter !== 'ALL'
                  ? 'No drivers match these filters.'
                  : 'No drivers have been added yet.'}
              </p>
              {(search || statusFilter !== 'ALL') && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('ALL');
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            displayDrivers.map((driver: any) => {
              const expired = isLicenseExpired(driver.licenseExpiry);

              return (
                <Card
                  key={driver.id}
                  className={`overflow-hidden ${bentoCardStyle} ${driver.status === 'SUSPENDED' || expired ? 'border-destructive/50' : ''}`}
                >
                  <CardContent className="p-0">
                    <div className="p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-4">
                          <Avatar className="h-12 w-12 border">
                            <AvatarImage
                              src={
                                driver.avatar && driver.avatar.startsWith('http')
                                  ? driver.avatar
                                  : undefined
                              }
                            />
                            <AvatarFallback className="bg-primary/10 text-primary">
                              {driver.name
                                .split(' ')
                                .map((n: string) => n[0])
                                .join('')
                                .substring(0, 2)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <h3 className="font-semibold text-lg">{driver.name}</h3>
                            <p className="text-sm text-muted-foreground">{driver.licenseNumber}</p>
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Actions for ${driver.name}`}
                              />
                            }
                          >
                            <MoreVertical aria-hidden="true" className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleOpenView(driver)}>
                              View Profile
                            </DropdownMenuItem>
                            {canEditDriver && (
                              <>
                                <DropdownMenuItem onClick={() => handleOpenEdit(driver)}>
                                  Edit Driver
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={() => handleOpenDelete(driver)}
                                >
                                  Archive Driver
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>

                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">Safety Score</p>
                          <div className="flex items-center gap-2">
                            <div className="font-semibold">{driver.safetyScore}</div>
                            {driver.safetyScore < 85 && (
                              <ShieldAlert className="h-4 w-4 text-warning" />
                            )}
                          </div>
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">Experience</p>
                          <div className="font-semibold">{driver.experienceYears} Years</div>
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">Trips Completed</p>
                          <div className="font-semibold">{driver.tripsCompleted}</div>
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">Status</p>
                          <Badge
                            variant="secondary"
                            className={
                              driver.status === 'AVAILABLE'
                                ? 'bg-success/10 text-success'
                                : driver.status === 'ON_TRIP'
                                  ? 'bg-info/10 text-info'
                                  : driver.status === 'SUSPENDED'
                                    ? 'bg-destructive/10 text-destructive'
                                    : 'bg-muted text-muted-foreground'
                            }
                          >
                            {driver.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    {(driver.status === 'SUSPENDED' || expired) && (
                      <div className="bg-destructive/10 px-6 py-3 border-t border-destructive/20">
                        <p className="text-xs font-medium text-destructive flex items-center gap-2">
                          <ShieldAlert className="h-4 w-4" />
                          {expired
                            ? 'Action Required: License Expired'
                            : 'Action Required: License Review'}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent>
          <form onSubmit={handleSave}>
            <DialogHeader>
              <DialogTitle>Edit Driver</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-1 gap-4 min-[380px]:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="edit-driver-name">Full Name</Label>
                  <Input
                    id="edit-driver-name"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-driver-contact">Contact Number</Label>
                  <Input
                    id="edit-driver-contact"
                    type="tel"
                    required
                    placeholder="+91XXXXXXXXXX"
                    value={formData.contactNumber}
                    onChange={(e) => setFormData({ ...formData, contactNumber: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-driver-license">License Number</Label>
                  <Input
                    id="edit-driver-license"
                    required
                    placeholder="MH1420210009823"
                    value={formData.licenseNumber}
                    onChange={(e) =>
                      setFormData({ ...formData, licenseNumber: e.target.value.toUpperCase() })
                    }
                    pattern="^[A-Za-z]{2}[0-9]{2} ?[0-9]{11}$"
                    title="Indian Driving License (e.g. MH1420210009823)"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-driver-category">License Category</Label>
                  <Input
                    id="edit-driver-category"
                    required
                    placeholder="LMV, HMV"
                    value={formData.licenseCategory}
                    onChange={(e) => setFormData({ ...formData, licenseCategory: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-driver-expiry">License Expiry</Label>
                  <Input
                    id="edit-driver-expiry"
                    type="date"
                    required
                    value={formData.licenseExpiry}
                    onChange={(e) => setFormData({ ...formData, licenseExpiry: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-driver-safety">Safety Score</Label>
                  <Input
                    id="edit-driver-safety"
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={formData.safetyScore}
                    onChange={(e) =>
                      setFormData({ ...formData, safetyScore: parseFloat(e.target.value) })
                    }
                  />
                </div>
                <div className="space-y-2 min-[380px]:col-span-2">
                  <Label htmlFor="edit-driver-status">Status</Label>
                  <Select
                    items={driverStatuses}
                    value={formData.status}
                    onValueChange={(v) => setFormData({ ...formData, status: v as string })}
                  >
                    <SelectTrigger id="edit-driver-status" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="AVAILABLE">Available</SelectItem>
                      {selectedDriver?.status === 'ON_TRIP' && (
                        <SelectItem value="ON_TRIP">On trip</SelectItem>
                      )}
                      <SelectItem value="OFF_DUTY">Off duty</SelectItem>
                      <SelectItem value="SUSPENDED">Suspended</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="submit">Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Driver Profile</DialogTitle>
          </DialogHeader>
          {selectedDriver &&
            (() => {
              let parsedAvatar = { contact: 'N/A', category: 'N/A' };
              try {
                if (selectedDriver.avatar) parsedAvatar = JSON.parse(selectedDriver.avatar);
                // eslint-disable-next-line unused-imports/no-unused-vars
              } catch (e) {}
              return (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 border-b pb-4">
                    <Avatar className="h-16 w-16 border">
                      <AvatarFallback className="bg-primary/10 text-primary">
                        {selectedDriver.name
                          .split(' ')
                          .map((n: string) => n[0])
                          .join('')
                          .substring(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h2 className="text-xl font-bold">{selectedDriver.name}</h2>
                      <p className="text-muted-foreground">{selectedDriver.licenseNumber}</p>
                      <Badge
                        className="mt-2"
                        variant={selectedDriver.status === 'AVAILABLE' ? 'default' : 'secondary'}
                      >
                        {selectedDriver.status}
                      </Badge>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Contact</p>
                      <p className="font-medium">{parsedAvatar.contact}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">License Category</p>
                      <p className="font-medium">{parsedAvatar.category}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">License Expiry</p>
                      <p className="font-medium">
                        {new Date(selectedDriver.licenseExpiry).toLocaleDateString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Safety Score</p>
                      <p className="font-medium">{selectedDriver.safetyScore}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Experience</p>
                      <p className="font-medium">{selectedDriver.experienceYears} Years</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Trips Completed</p>
                      <p className="font-medium">{selectedDriver.tripsCompleted}</p>
                    </div>
                  </div>
                </div>
              );
            })()}
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Driver?</AlertDialogTitle>
            <AlertDialogDescription>
              This will archive the driver {selectedDriver?.name}. It will no longer appear in
              active lists.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleArchive}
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
