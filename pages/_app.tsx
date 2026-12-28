import '@/styles/globals.css';
import type { AppProps } from 'next/app';
import { Space_Grotesk } from 'next/font/google';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import Layout from '@/components/layout/Layout';
import SessionGate from '@/components/auth/SessionGate';
import { SWRConfig } from 'swr';

import { ThemeProvider } from 'next-themes';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
});

const sessionCache = { provider: () => new Map() };

export default function App({ Component, pageProps, router }: AppProps) {
  // The public home and account pages render outside the workspace shell.
  const isPublicPage = [
    '/',
    '/404',
    '/login',
    '/forgot-password',
    '/reset-password',
    '/setup-account',
  ].includes(router.pathname);

  return (
    <ThemeProvider attribute="class" defaultTheme="light" disableTransitionOnChange>
      <style jsx global>{`
        :root {
          --font-space-grotesk: ${spaceGrotesk.style.fontFamily};
        }
      `}</style>
      <div className="min-h-screen font-sans antialiased text-foreground">
        <TooltipProvider>
          {isPublicPage ? (
            <Component {...pageProps} />
          ) : (
            <SWRConfig value={sessionCache}>
              <SessionGate>
                <Layout>
                  <Component {...pageProps} />
                </Layout>
              </SessionGate>
            </SWRConfig>
          )}
          <Toaster />
        </TooltipProvider>
      </div>
    </ThemeProvider>
  );
}
