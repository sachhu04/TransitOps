import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/router';
import useSWR, { SWRConfig } from 'swr';
import { Button } from '@/components/ui/button';
import { ApiError, fetchJson } from '@/lib/api-client';
import type { SessionUser } from '@/lib/auth';

const SessionContext = createContext<SessionUser | null>(null);
const sessionCache = { provider: () => new Map() };

export function useSessionUser() {
  const user = useContext(SessionContext);
  if (!user) throw new Error('useSessionUser must be used inside SessionGate');
  return user;
}

export default function SessionGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const {
    data: user,
    error,
    mutate,
  } = useSWR<SessionUser, Error>('/api/auth/session', fetchJson, {
    shouldRetryOnError: false,
    dedupingInterval: 0,
  });
  const signedOut = error instanceof ApiError && error.status === 401;

  useEffect(() => {
    if (signedOut) void router.replace('/login');
  }, [router, signedOut]);

  if (error && !signedOut) {
    return (
      <main className="grid min-h-dvh place-content-center gap-4 p-6">
        <p role="alert">Could not check your session. Please try again.</p>
        <Button onClick={() => void mutate()}>Retry</Button>
      </main>
    );
  }

  if (!user || signedOut) {
    return (
      <p className="p-6 text-muted-foreground" role="status">
        Checking your session…
      </p>
    );
  }

  return (
    <SessionContext.Provider value={user}>
      {/* Keep cached fleet data scoped to the current account. */}
      <SWRConfig key={user.id} value={sessionCache}>
        {children}
      </SWRConfig>
    </SessionContext.Provider>
  );
}
