import { useState, type RefObject } from 'react';
import Link from 'next/link';
import { Menu, Bell } from 'lucide-react';
import useSWR from 'swr';
import { toast } from 'sonner';
import { Button, buttonVariants } from '@/components/ui/button';
import { ModeToggle } from '@/components/mode-toggle';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CommandMenu } from '@/components/ui/command-menu';
import { fetchJson } from '@/lib/api-client';
import { RequestError } from '@/components/ui/request-error';

type Notification = { id: string; title: string; description: string };

export default function TopNav({
  menuTrigger,
  menuOpen,
  onMenuClick,
}: {
  menuTrigger: RefObject<HTMLButtonElement | null>;
  menuOpen: boolean;
  onMenuClick: () => void;
}) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const {
    data: notifications = [],
    error,
    isLoading,
    mutate,
  } = useSWR<Notification[]>('/api/notifications', fetchJson);

  async function resolve(notificationId: string) {
    try {
      const res = await fetch('/api/notifications/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        toast.error(data?.message ?? 'Could not resolve this notification');
        return;
      }
      if (notificationId === 'pending-trips') {
        await mutate(
          notifications.filter(({ id }) => id !== notificationId),
          { revalidate: false }
        );
      } else {
        await mutate();
      }
    } catch {
      toast.error('Could not resolve this notification');
    }
  }

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 md:px-7">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          ref={menuTrigger}
          onClick={onMenuClick}
          aria-label="Open workspace navigation"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
        >
          <Menu />
        </Button>
        <CommandMenu />
      </div>
      <div className="flex items-center gap-2">
        <Popover open={notificationsOpen} onOpenChange={setNotificationsOpen}>
          <PopoverTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="relative"
                aria-label={`Notifications (${notifications.length})`}
              />
            }
          >
            <Bell />
            {notifications.length > 0 && (
              <span
                aria-hidden="true"
                className="absolute right-2 top-2 size-2 rounded-full bg-primary"
              />
            )}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] p-0">
            <h2 className="border-b border-border p-4 text-sm font-semibold">Notifications</h2>
            <div className="max-h-80 overflow-auto">
              {error ? (
                <RequestError message="Could not load notifications." retry={() => void mutate()} />
              ) : isLoading ? (
                <p role="status" className="p-4 text-sm text-muted-foreground">
                  Loading notifications…
                </p>
              ) : notifications.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">No new notifications.</p>
              ) : (
                notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className="space-y-2 border-b border-border p-4 last:border-0"
                  >
                    <h3 className="text-sm font-medium">{notification.title}</h3>
                    <p className="text-sm text-muted-foreground">{notification.description}</p>
                    {notification.id.startsWith('driver-') ? (
                      <Link
                        href="/drivers"
                        className={buttonVariants({ size: 'sm', variant: 'outline' })}
                        onClick={() => setNotificationsOpen(false)}
                      >
                        Review driver records
                      </Link>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void resolve(notification.id)}
                      >
                        {notification.id.startsWith('vehicle-') ? 'Mark available' : 'Dismiss'}
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>
          </PopoverContent>
        </Popover>
        <ModeToggle />
      </div>
    </header>
  );
}
