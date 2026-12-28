import { useState, useSyncExternalStore, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import AuthLayout, { AuthMessage, authInputClass, authLinkClass } from './AuthLayout';
import { PasswordField } from './PasswordField';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export default function SetPassword({ mode }: { mode: 'reset' | 'setup' }) {
  const router = useRouter();
  // Static pages cannot read the URL token until the router is ready on the client.
  const hydrated = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [showRecovery, setShowRecovery] = useState(false);
  const token = typeof router.query.token === 'string' ? router.query.token : '';
  const validLink = /^[a-f0-9]{64}$/.test(token);
  const isReset = mode === 'reset';
  const recover = isReset ? (
    <Link href="/forgot-password" className={authLinkClass}>
      Request a new reset link
    </Link>
  ) : (
    <span>Ask your TransitOps administrator for a new invitation.</span>
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !validLink) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    setError('');
    setShowRecovery(false);

    if (password.length < 12) {
      setError('Use at least 12 characters.');
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError('Your password is too long. Choose a shorter one.');
      return;
    }
    if (password !== form.get('confirmPassword')) {
      setError('Passwords don’t match. Re-enter the confirmation.');
      return;
    }

    setPending(true);
    try {
      const response = await fetch(
        isReset ? '/api/auth/reset-password' : '/api/auth/setup-account',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, password }),
        }
      );
      if (response.ok) {
        setSuccess(true);
      } else if (response.status === 400) {
        const body = await response.json().catch(() => null);
        setShowRecovery(true);
        setError(
          typeof body?.message === 'string' ? body.message : 'This link is no longer valid.'
        );
      } else {
        setError('Could not save your password right now. Try again in a few minutes.');
      }
    } catch {
      setError('Could not reach TransitOps. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      title={
        success
          ? isReset
            ? 'Password updated'
            : 'Account activated'
          : isReset
            ? 'Choose a new password'
            : 'Set up your account'
      }
      description={
        success
          ? 'Sign in with your new password.'
          : 'Choose a password with at least 12 characters.'
      }
      backToSignIn={!success}
    >
      {success ? (
        <Link href="/login" className={buttonVariants({ className: 'h-11 w-full' })}>
          Sign in
        </Link>
      ) : !hydrated || !router.isReady ? (
        <p role="status" className="text-sm text-muted-foreground">
          Checking your link…
        </p>
      ) : !validLink ? (
        <AuthMessage error>
          <p>
            {isReset
              ? 'This password reset link is incomplete or invalid.'
              : 'This invitation link is incomplete or invalid.'}
          </p>
          <p className="mt-2">{recover}</p>
        </AuthMessage>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && <AuthMessage error>{error}</AuthMessage>}
          <PasswordField label="New password" autoComplete="new-password" />
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              className={authInputClass}
            />
          </div>
          <Button type="submit" className="h-11 w-full" disabled={pending}>
            {pending ? 'Saving password…' : 'Save password'}
          </Button>
          {showRecovery && <p className="text-sm text-muted-foreground">{recover}</p>}
        </form>
      )}
    </AuthLayout>
  );
}
