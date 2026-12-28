import { useState, type FormEvent } from 'react';
import { useSessionUser } from '@/components/auth/SessionGate';
import { fetchJson } from '@/lib/api-client';
import type { SessionUser } from '@/lib/auth';
import useSWR from 'swr';
import Head from 'next/head';
import { roleLabel } from '@/components/layout/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { RequestError } from '@/components/ui/request-error';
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
  const [inviting, setInviting] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState<{
    kind: 'error' | 'success';
    message: string;
  }>();
  const [deletingUserId, setDeletingUserId] = useState<string>();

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

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inviting) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('name') ?? '').trim();
    const email = String(data.get('email') ?? '').trim();
    const role = data.get('role');
    setInviteFeedback(undefined);
    if (name.length < 2) {
      setInviteFeedback({ kind: 'error', message: 'Enter a name with at least two characters.' });
      return;
    }
    setInviting(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, role }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setInviteFeedback({
          kind: 'error',
          message: result?.message ?? 'Could not send the invitation. Try again.',
        });
        return;
      }
      form.reset();
      setInviteFeedback({ kind: 'success', message: `Invitation sent to ${email}.` });
      void fetchUsers();
    } catch {
      setInviteFeedback({
        kind: 'error',
        message: 'Could not send the invitation. Check your connection and try again.',
      });
    } finally {
      setInviting(false);
    }
  }

  async function deleteMember(id: string) {
    if (deletingUserId) return;
    setDeletingUserId(id);
    try {
      const response = await fetch('/api/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        toast.error(result?.message ?? 'Could not delete the user.');
        return;
      }
      toast.success('User deleted');
      void fetchUsers();
    } catch {
      toast.error('Could not delete the user. Check your connection and try again.');
    } finally {
      setDeletingUserId(undefined);
    }
  }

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
              {user.role === 'ADMIN'
                ? 'View your account details and manage team access.'
                : 'View your account details and assigned role.'}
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
              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle>Invite New User</CardTitle>
                  <CardDescription>Email a setup link to a team member.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={invite} className="max-w-md space-y-4">
                    {inviteFeedback && (
                      <p
                        className={
                          inviteFeedback.kind === 'error'
                            ? 'text-sm text-destructive'
                            : 'text-sm text-success'
                        }
                        role={inviteFeedback.kind === 'error' ? 'alert' : 'status'}
                      >
                        {inviteFeedback.message}
                      </p>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="name">Full Name</Label>
                      <Input id="name" name="name" required minLength={2} autoComplete="off" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email Address</Label>
                      <Input
                        id="email"
                        name="email"
                        type="email"
                        required
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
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
                    <Button type="submit" disabled={inviting} className="h-10 w-full sm:w-auto">
                      {inviting ? 'Sending invitation…' : 'Send invitation'}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle>Active Users</CardTitle>
                  <CardDescription>Manage active members of your organization.</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table aria-label="Active users">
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
                          <TableCell colSpan={4}>
                            <RequestError
                              message="Could not load team members."
                              retry={() => void fetchUsers()}
                            />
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
                          <TableCell>{roleLabel(u.role)}</TableCell>
                          <TableCell className="text-right">
                            {u.id === user.id ? (
                              <span className="text-xs text-muted-foreground">Your account</span>
                            ) : (
                              <AlertDialog>
                                <AlertDialogTrigger
                                  render={
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      disabled={!!deletingUserId}
                                      aria-label={`Delete ${u.name}`}
                                    />
                                  }
                                >
                                  {deletingUserId === u.id ? 'Deleting…' : 'Delete'}
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete {u.name}?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      This removes their account and ends their access to the
                                      workspace.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Keep account</AlertDialogCancel>
                                    <AlertDialogCancel
                                      variant="destructive"
                                      onClick={() => void deleteMember(u.id)}
                                    >
                                      Delete user
                                    </AlertDialogCancel>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {invitations.length > 0 && (
                <Card className="min-w-0">
                  <CardHeader>
                    <CardTitle>Pending Invitations</CardTitle>
                    <CardDescription>
                      Users who have been invited but haven&apos;t set up their accounts.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Table aria-label="Pending invitations">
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
                            <TableCell>{roleLabel(inv.role)}</TableCell>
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
