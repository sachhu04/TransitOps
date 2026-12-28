import type { ReactNode } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { ArrowLeft, Map } from 'lucide-react';
import { ModeToggle } from '@/components/mode-toggle';
import { cn } from '@/lib/utils';

export const authInputClass =
  'h-11 border-muted-foreground/50 px-3 focus-visible:border-primary focus-visible:ring-primary/20';

export const authLinkClass =
  'rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

export function AuthMessage({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={cn(
        'rounded-md border px-3.5 py-3 text-sm leading-relaxed',
        error
          ? 'border-destructive/30 bg-destructive/5 text-foreground'
          : 'border-border bg-muted/50'
      )}
    >
      {children}
    </div>
  );
}

export default function AuthLayout({
  title,
  description,
  backToSignIn = false,
  children,
}: {
  title: string;
  description: string;
  backToSignIn?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Head>
        <title>{title} | TransitOps</title>
      </Head>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/login"
            className="flex items-center gap-2.5 rounded-md font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
          >
            <span className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">
              <Map aria-hidden="true" className="size-4" />
            </span>
            TransitOps
          </Link>
          <ModeToggle />
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center px-5 py-10 sm:items-center sm:py-16">
        <section
          aria-labelledby="auth-heading"
          className="w-full max-w-[28rem] sm:rounded-xl sm:border sm:border-border sm:bg-card sm:p-8 sm:shadow-sm"
        >
          {backToSignIn && (
            <Link
              href="/login"
              className={cn(authLinkClass, 'mb-6 inline-flex min-h-8 items-center gap-2 text-sm')}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              Back to sign in
            </Link>
          )}
          <h1 id="auth-heading" className="text-3xl font-semibold tracking-tight">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
          <div className="mt-6">{children}</div>
        </section>
      </main>
    </div>
  );
}
