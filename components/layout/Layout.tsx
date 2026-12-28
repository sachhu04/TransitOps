import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { useRouter } from 'next/router';
import Sidebar from './Sidebar';
import TopNav from './TopNav';

export default function Layout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLElement>(null);
  const { pathname } = useRouter();

  useEffect(() => {
    const main = content.current;
    if (!main) return;

    // Authenticated content may mount after the browser first looks for the fragment.
    const target = document.getElementById(window.location.hash.slice(1));
    if (target && target !== main && main.contains(target)) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
    } else {
      main.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)');
    const closeDrawerOnDesktop = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    desktop.addEventListener('change', closeDrawerOnDesktop);
    return () => desktop.removeEventListener('change', closeDrawerOnDesktop);
  }, []);

  return (
    <div className="flex h-dvh overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:p-3"
      >
        Skip to content
      </a>
      <aside className="hidden w-60 shrink-0 border-r border-border bg-sidebar lg:flex">
        <Sidebar />
      </aside>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          finalFocus={menuTrigger}
          className="w-64 max-w-[90vw] gap-0 bg-sidebar"
        >
          <SheetTitle className="sr-only">Fleet workspace navigation</SheetTitle>
          <Sidebar onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav
          menuTrigger={menuTrigger}
          menuOpen={menuOpen}
          onMenuClick={() => setMenuOpen(true)}
        />
        <main
          ref={content}
          id="main-content"
          tabIndex={-1}
          className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-5 lg:p-6 motion-safe:scroll-smooth"
        >
          <div key={pathname} className="mx-auto max-w-7xl motion-safe:animate-page-enter">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
