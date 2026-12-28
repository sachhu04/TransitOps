import useSWR from 'swr';
import { fetchJson } from '@/lib/api-client';
import type { ActivityRecord } from '@/lib/operations-types';
import { RequestError } from '@/components/ui/request-error';
import { formatTimestamp } from './format';

export function RecentActivity() {
  const {
    data: logs,
    isLoading,
    error,
    mutate,
  } = useSWR<ActivityRecord[]>('/api/audit', fetchJson);

  return (
    <section aria-labelledby="dashboard-activity" className="rounded-xl border bg-card">
      <h2 id="dashboard-activity" className="border-b px-4 py-4 font-semibold sm:px-5">
        Recent activity
      </h2>
      {error ? (
        <div className="p-4">
          <RequestError message="Could not load activity." retry={() => void mutate()} />
        </div>
      ) : isLoading ? (
        <p role="status" className="p-4 text-sm text-muted-foreground">
          Loading activity…
        </p>
      ) : !logs?.length ? (
        <p className="p-4 text-sm text-muted-foreground">No recent activity.</p>
      ) : (
        <ul className="divide-y">
          {logs.slice(0, 5).map((log) => (
            <li
              key={log.id}
              className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-sm sm:px-5"
            >
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <p>
                  <span className="font-medium">{log.userName}</span>{' '}
                  {log.action.replaceAll('_', ' ').toLowerCase()}
                </p>
                {log.details && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{log.details}</p>
                )}
              </div>
              <time dateTime={log.createdAt} className="text-xs text-muted-foreground">
                {formatTimestamp(log.createdAt)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
