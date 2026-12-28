import { useSessionUser } from '@/components/auth/SessionGate';
import { fetchJson } from '@/lib/api-client';
import type { SessionUser } from '@/lib/auth';
import useSWR from 'swr';
import Head from 'next/head';
import { roleLabel } from '@/components/layout/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function Settings() {
  const user = useSessionUser();
  const {
    data: team,
    mutate: fetchUsers,
    error: teamError,
    isLoading: teamLoading,
  } = useSWR<{
    users: SessionUser[];
    invitations: (SessionUser & { expiresAt: string })[];
  }>(user.role === 'ADMIN' ? '/api/users' : null, fetchJson);
  const teamUsers = team?.users ?? [];
  const invitations = team?.invitations ?? [];

  const bentoCardStyle =
    'group hover:border-border/80 transition-all duration-300 hover:shadow-md flex flex-col';

  return (
    <>
      <Head>
        <title>Settings | TransitOps</title>
      </Head>

      <div className="flex-1 space-y-8 p-1 sm:p-4">
        {/* Classy Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-border/60">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
            <p className="text-sm text-muted-foreground">
              View your account details and manage team access.
            </p>
          </div>
        </div>

        <Tabs defaultValue="general" className="space-y-6">
          <TabsList>
            <TabsTrigger value="general">Account</TabsTrigger>
            {user?.role === 'ADMIN' && <TabsTrigger value="team">Team Management</TabsTrigger>}
          </TabsList>

          <TabsContent value="general">
            <Card className="max-w-xl">
              <CardHeader>
                <CardTitle>Your account</CardTitle>
                <CardDescription>
                  Contact your administrator to change your account details.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Name</dt>
                    <dd className="mt-1 font-medium">{user.name}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Assigned role</dt>
                    <dd className="mt-1 font-medium">{roleLabel(user.role)}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="mt-1 break-all font-medium">{user.email}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          </TabsContent>

          {user?.role === 'ADMIN' && (
            <TabsContent value="team" className="space-y-6">
              <Card className={bentoCardStyle}>
                <CardHeader>
                  <CardTitle>Invite New User</CardTitle>
                  <CardDescription>
                    Generate a magic link to invite a new employee to TransitOps.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.target as HTMLFormElement;
                      const formData = new FormData(form);
                      const name = formData.get('name') as string;
                      const email = formData.get('email') as string;
                      const role = formData.get('role') as string;

                      try {
                        const res = await fetch('/api/auth/register', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                          },
                          body: JSON.stringify({ name, email, role }),
                        });

                        const data = await res.json();
                        if (res.ok) {
                          toast.success(`Invitation sent successfully to ${email}!`);
                          form.reset();
                          fetchUsers();
                        } else {
                          toast.error(`Error: ${data.message}`);
                        }
                        // eslint-disable-next-line unused-imports/no-unused-vars
                      } catch (error) {
                        toast.error('Failed to invite user');
                      }
                    }}
                    className="space-y-4 max-w-md"
                  >
                    <div className="space-y-2">
                      <Label htmlFor="name">Full Name</Label>
                      <Input id="name" name="name" required placeholder="John Doe" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email Address</Label>
                      <Input
                        id="email"
                        name="email"
                        type="email"
                        required
                        placeholder="john@transitops.in"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="role">Role</Label>
                      <select
                        id="role"
                        name="role"
                        required
                        className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-transparent px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <option value="FLEET_MANAGER">Fleet Manager</option>
                        <option value="DISPATCHER">Dispatcher</option>
                        <option value="SAFETY_OFFICER">Safety Officer</option>
                        <option value="FINANCIAL_ANALYST">Financial Analyst</option>
                      </select>
                    </div>
                    <Button type="submit" className="w-full">
                      Send Email Invitation
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card className={bentoCardStyle}>
                <CardHeader>
                  <CardTitle>Active Users</CardTitle>
                  <CardDescription>Manage active members of your organization.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {teamError && (
                        <TableRow>
                          <TableCell colSpan={4} role="alert">
                            Could not load team members.
                          </TableCell>
                        </TableRow>
                      )}
                      {teamLoading && (
                        <TableRow>
                          <TableCell colSpan={4} role="status">
                            Loading team members…
                          </TableCell>
                        </TableRow>
                      )}
                      {teamUsers.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">{u.name}</TableCell>
                          <TableCell>{u.email}</TableCell>
                          <TableCell>{u.role}</TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={async () => {
                                if (confirm(`Are you sure you want to delete ${u.name}?`)) {
                                  try {
                                    const res = await fetch('/api/users', {
                                      method: 'DELETE',
                                      headers: {
                                        'Content-Type': 'application/json',
                                      },
                                      body: JSON.stringify({ id: u.id }),
                                    });
                                    if (res.ok) {
                                      toast.success('User deleted');
                                      fetchUsers();
                                    } else {
                                      const data = await res.json();
                                      toast.error(data.message || 'Failed to delete user');
                                    }
                                    // eslint-disable-next-line unused-imports/no-unused-vars
                                  } catch (e) {
                                    toast.error('Error deleting user');
                                  }
                                }
                              }}
                            >
                              Delete
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {invitations.length > 0 && (
                <Card className={bentoCardStyle}>
                  <CardHeader>
                    <CardTitle>Pending Invitations</CardTitle>
                    <CardDescription>
                      Users who have been invited but haven&apos;t set up their accounts.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead>Role</TableHead>
                          <TableHead>Expires</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {invitations.map((inv) => (
                          <TableRow key={inv.id}>
                            <TableCell className="font-medium">{inv.name}</TableCell>
                            <TableCell>{inv.email}</TableCell>
                            <TableCell>{inv.role}</TableCell>
                            <TableCell>{new Date(inv.expiresAt).toLocaleDateString()}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          )}
        </Tabs>
      </div>
    </>
  );
}
