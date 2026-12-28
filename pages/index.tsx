import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ChartNoAxesCombined, Route, Wrench } from 'lucide-react';
import { BrandLink } from '@/components/layout/BrandLink';
import { ModeToggle } from '@/components/mode-toggle';
import { buttonVariants } from '@/components/ui/button';
import dashboardPreviewLight from '@/docs/screenshots/dashboard-preview-light.png';
import dashboardPreviewDark from '@/docs/screenshots/dashboard-preview-dark.png';

const previews = [
  { image: dashboardPreviewLight, visibility: 'block dark:hidden' },
  { image: dashboardPreviewDark, visibility: 'hidden dark:block' },
];

const capabilities = [
  {
    name: 'Dispatch and drivers',
    detail:
      'Assign available drivers and vehicles, follow open trips, and leave notes for the next shift.',
    icon: Route,
  },
  {
    name: 'Fleet and maintenance',
    detail:
      'Keep vehicle and driver records, track license expiry, and schedule or record service.',
    icon: Wrench,
  },
  {
    name: 'Fuel and reporting',
    detail:
      'Record fuel and expenses, review costs by trip, and export fleet snapshots as CSV or PDF.',
    icon: ChartNoAxesCombined,
  },
];

const textLink =
  'rounded-sm text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary';

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Head>
        <title>TransitOps | Fleet operations and dispatch</title>
        <meta
          name="description"
          content="Dispatch trips, track vehicle availability, schedule maintenance, and review fleet costs in TransitOps."
        />
      </Head>
      <a
        href="#landing-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:p-3"
      >
        Skip to content
      </a>
      <header className="border-b border-border bg-card">
        <nav
          aria-label="Main navigation"
          className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8"
        >
          <BrandLink />
          <div className="flex items-center gap-3 sm:gap-6">
            <a href="#capabilities" className={`hidden sm:inline ${textLink}`}>
              Capabilities
            </a>
            <ModeToggle />
            <Link
              href="/login"
              className={buttonVariants({ variant: 'outline', className: 'h-9 px-3' })}
            >
              Sign in
            </Link>
          </div>
        </nav>
      </header>

      <main id="landing-content" tabIndex={-1} className="flex-1 motion-safe:animate-page-enter">
        <section
          aria-labelledby="home-title"
          className="mx-auto grid max-w-7xl items-center gap-9 px-4 py-12 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.35fr)] lg:gap-12 lg:py-20"
        >
          <div className="max-w-xl">
            <h1
              id="home-title"
              className="max-w-[16ch] text-4xl leading-[1.09] font-semibold tracking-tight sm:text-5xl"
            >
              Keep your fleet and dispatch in sync.
            </h1>
            <p className="mt-4 max-w-[39ch] text-base leading-relaxed text-muted-foreground">
              Plan trips, see which vehicles are available, and keep maintenance and operating costs
              in one workspace.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Link href="/login" className={buttonVariants({ className: 'h-11 gap-2 px-4' })}>
                Sign in to TransitOps <ArrowRight aria-hidden="true" />
              </Link>
              <a href="#capabilities" className={`py-2 sm:hidden ${textLink}`}>
                View capabilities
              </a>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">Workspace access is by invitation.</p>
          </div>
          <figure className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <figcaption className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border px-3 py-3 sm:px-4">
              <span className="text-sm font-medium">Dashboard preview</span>
              <span className="text-xs text-muted-foreground">Sample fleet data</span>
            </figcaption>
            {previews.map(({ image, visibility }) => (
              <a
                key={image.src}
                href={image.src}
                target="_blank"
                rel="noopener noreferrer"
                className={`group ${visibility} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary`}
                aria-label="Enlarge dashboard preview (opens in a new tab)"
              >
                <Image
                  src={image}
                  alt="TransitOps dashboard showing vehicle availability, recent trips, and shift notes."
                  sizes="(min-width: 1280px) 734px, (min-width: 1024px) 56vw, (min-width: 640px) calc(100vw - 4rem), calc(100vw - 2rem)"
                  quality={90}
                  loading="eager"
                  className="h-auto w-full"
                />
                <span className="flex items-center justify-end gap-1.5 border-t border-border px-3 py-2.5 text-xs font-medium text-muted-foreground group-hover:text-foreground motion-safe:transition-colors sm:px-4">
                  Enlarge dashboard preview <ArrowUpRight aria-hidden="true" className="size-3.5" />
                </span>
              </a>
            ))}
          </figure>
        </section>

        <section
          id="capabilities"
          tabIndex={-1}
          aria-labelledby="capabilities-title"
          className="scroll-mt-4 border-y border-border bg-card"
        >
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-12">
            <h2 id="capabilities-title" className="text-2xl font-semibold tracking-tight">
              What you can do in TransitOps
            </h2>
            <ul className="mt-6 grid gap-6 md:grid-cols-3 md:gap-8">
              {capabilities.map(({ name, detail, icon: Icon }) => (
                <li key={name} className="border-t border-border pt-4">
                  <h3 className="flex items-center gap-2.5 font-semibold">
                    <Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    {name}
                  </h3>
                  <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                    {detail}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="bg-background">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-6 text-sm text-muted-foreground sm:px-8">
          <span className="font-medium text-foreground">TransitOps</span>
          <Link href="/login" className={textLink}>
            Sign in to your workspace
          </Link>
        </div>
      </footer>
    </div>
  );
}
