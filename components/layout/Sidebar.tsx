import Link from 'next/link';
import { useRouter } from 'next/router';
import { LogOut, Map } from 'lucide-react';
import { toast } from 'sonner';
import { useSessionUser } from '@/components/auth/SessionGate';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { navigationFor, roleLabel } from './navigation';

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  const user = useSessionUser();

  async function logout() {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) throw new Error('Sign out failed');
      window.location.replace('/login');
    } catch {
      toast.error('Could not sign out. Try again.');
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-border px-5">
        <span className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">
          <Map aria-hidden="true" className="size-4" />
        </span>
        <span className="font-semibold">TransitOps</span>
      </div>
      <nav aria-label="Fleet workspace" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {navigationFor(user.role).map(({ name, href, icon: Icon }) => {
          const active = router.pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              onClick={onNavigate}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors motion-reduce:transition-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring',
                active ? 'bg-primary/10 text-primary' : 'text-muted-foreground'
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
              {name}
            </Link>
          );
        })}
      </nav>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border p-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{roleLabel(user.role)}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={logout} aria-label="Sign out" title="Sign out">
          <LogOut />
        </Button>
      </div>
    </div>
  );
}
