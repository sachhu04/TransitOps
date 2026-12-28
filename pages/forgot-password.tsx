import { useState, type FormEvent } from 'react';
import AuthLayout, { AuthMessage, authInputClass } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function ForgotPassword() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError('');

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.get('email') }),
      });
      if (response.ok) {
        setSent(true);
      } else if (response.status === 400) {
        setError('Enter a valid work email address.');
      } else {
        setError('Password reset is temporarily unavailable. Try again in a few minutes.');
      }
    } catch {
      setError('Could not reach TransitOps. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      title={sent ? 'Check your email' : 'Reset your password'}
      description={
        sent
          ? 'You can return to sign in after choosing a new password.'
          : 'Enter your work email to request a reset link.'
      }
      backToSignIn
    >
      {sent ? (
        <AuthMessage>
          If an account uses that address, you’ll receive a reset link. Check your spam folder if it
          doesn’t arrive.
        </AuthMessage>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && <AuthMessage error>{error}</AuthMessage>}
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
              className={authInputClass}
            />
          </div>
          <Button type="submit" className="h-11 w-full" disabled={pending}>
            {pending ? 'Sending link…' : 'Send reset link'}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
