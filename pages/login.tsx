import { useState, type FormEvent } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Eye, EyeOff, Map } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ModeToggle } from '@/components/mode-toggle';

const roles = {
  ADMIN: 'Administrator',
  FLEET_MANAGER: 'Fleet Manager',
  DISPATCHER: 'Dispatcher',
  SAFETY_OFFICER: 'Safety Officer',
  FINANCIAL_ANALYST: 'Financial Analyst',
};

export default function Login() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.get('email'),
          password: form.get('password'),
          role: form.get('role'),
          rememberMe: form.has('rememberMe'),
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setError(body?.message ?? 'Could not sign in. Try again.');
        return;
      }
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      await router.replace('/dashboard');
    } catch {
      setError('Could not sign in. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] bg-background md:grid-rows-1 md:grid-cols-[minmax(16rem,1fr)_minmax(24rem,1.2fr)]">
      <Head>
        <title>Sign in | TransitOps</title>
      </Head>
      <div className="flex justify-between gap-4 border-b border-border bg-muted/40 p-5 md:flex-col md:border-r md:border-b-0 md:p-10">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground">
            <Map aria-hidden="true" className="size-5" />
          </span>
          <span className="text-lg font-semibold">TransitOps</span>
        </div>
        <div className="hidden max-w-sm md:block">
          <p className="text-3xl font-semibold tracking-tight">
            Fleet operations in one workspace.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Coordinate drivers and trips, track vehicle availability, and review operating costs.
          </p>
        </div>
        <ModeToggle />
      </div>
      <div className="grid items-start px-5 py-10 md:items-center md:px-12">
        <section className="mx-auto w-full max-w-sm">
          <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Use your work email and assigned role.
          </p>
          <form onSubmit={handleSubmit} className="mt-7 space-y-5" aria-busy={pending}>
            {error && (
              <p
                role="alert"
                className="rounded-md border border-destructive p-3 text-sm text-destructive"
              >
                {error}
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Work email</Label>
              <Input id="email" name="email" type="email" autoComplete="username" required />
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="text-sm font-medium text-primary underline underline-offset-4"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  className="pr-12"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute inset-y-0 right-0 h-full"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="role">Assigned role</Label>
              <select
                id="role"
                name="role"
                required
                defaultValue=""
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring"
              >
                <option value="" disabled>
                  Select a role
                </option>
                {Object.entries(roles).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="rememberMe" className="size-4 accent-primary" />
              Remember me for 30 days
            </label>
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </section>
      </div>
    </main>
  );
}
