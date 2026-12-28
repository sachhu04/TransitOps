import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import AuthLayout, {
  AuthMessage,
  authInputClass,
  authLinkClass,
} from '@/components/auth/AuthLayout';
import { PasswordField } from '@/components/auth/PasswordField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type SignInError = { message: string; credentials?: boolean };

export default function Login() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<SignInError>();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(undefined);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.get('email'),
          password: form.get('password'),
          rememberMe: form.has('rememberMe'),
        }),
      });
      if (response.status === 401) {
        setError({
          message:
            'Email or password is incorrect. Check both and try again, or reset your password.',
          credentials: true,
        });
        return;
      }
      if (response.status === 429) {
        setError({ message: 'Too many sign-in attempts. Wait 15 minutes before trying again.' });
        return;
      }
      if (response.status === 400) {
        setError({ message: 'Enter a valid work email and password.' });
        return;
      }
      if (!response.ok) {
        setError({
          message:
            'Sign-in is temporarily unavailable. Try again in a few minutes. If it continues, contact your TransitOps administrator.',
        });
        return;
      }

      // Storage may be disabled by the browser. The server already set the session cookie.
      try {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      } catch {
        // The cookie can still be used when local storage is blocked.
      }
      await router.replace('/dashboard');
    } catch {
      setError({ message: 'Could not reach TransitOps. Check your connection and try again.' });
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout title="Sign in" description="Use your work email to access your fleet workspace.">
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <AuthMessage error>
            <span id="sign-in-error">{error.message}</span>
          </AuthMessage>
        )}
        <div className="space-y-2">
          <Label htmlFor="email">Work email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            required
            aria-invalid={error?.credentials}
            aria-describedby={error?.credentials ? 'sign-in-error' : undefined}
            className={authInputClass}
          />
        </div>
        <PasswordField
          label="Password"
          autoComplete="current-password"
          invalid={error?.credentials}
          describedBy={error?.credentials ? 'sign-in-error' : undefined}
        />
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            name="rememberMe"
            aria-describedby="remember-hint"
            className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          />
          <span>
            Keep me signed in for 30 days
            <span id="remember-hint" className="mt-0.5 block text-xs text-muted-foreground">
              Use on a private device.
            </span>
          </span>
        </label>
        <Button type="submit" className="h-11 w-full" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </Button>
        <p className="text-center text-sm">
          <Link href="/forgot-password" className={authLinkClass}>
            Forgot your password?
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
