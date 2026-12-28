import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { Search } from 'lucide-react';
import { useSessionUser } from '@/components/auth/SessionGate';
import { navigationFor } from '@/components/layout/navigation';
import { Button } from '@/components/ui/button';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';

export function CommandMenu() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { role } = useSessionUser();

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.key === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((previous) => !previous);
      }
    }
    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, []);

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} aria-keyshortcuts="Control+K Meta+K">
        <Search aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Find a page</span>
        <kbd aria-hidden="true" className="ml-3 hidden text-xs text-muted-foreground lg:inline">
          Ctrl/⌘ K
        </kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Find a page">
        <CommandInput placeholder="Search workspace pages" />
        <CommandList>
          <CommandEmpty>No matching pages.</CommandEmpty>
          <CommandGroup heading="Workspace">
            {navigationFor(role).map(({ href, icon: Icon, name }) => (
              <CommandItem
                key={href}
                onSelect={() => {
                  setOpen(false);
                  void router.push(href);
                }}
              >
                <Icon />
                {name}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
