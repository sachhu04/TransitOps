import Link from 'next/link';
import { Map } from 'lucide-react';

export function BrandLink() {
  return (
    <Link
      href="/"
      aria-label="TransitOps home"
      className="inline-flex min-h-10 shrink-0 items-center gap-2.5 rounded-md font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      <span className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">
        <Map aria-hidden="true" className="size-4" />
      </span>
      TransitOps
    </Link>
  );
}
