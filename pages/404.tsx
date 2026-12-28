import Head from 'next/head';
import Link from 'next/link';
import { BrandLink } from '@/components/layout/BrandLink';
import { ModeToggle } from '@/components/mode-toggle';
import { buttonVariants } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Head>
        <title>Page not found | TransitOps</title>
      </Head>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
          <BrandLink />
          <ModeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-8 motion-safe:animate-page-enter">
        <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Check the address or return to the home page.
        </p>
        <Link href="/" className={buttonVariants({ className: 'mt-6 h-10' })}>
          Back to home
        </Link>
      </main>
    </div>
  );
}
