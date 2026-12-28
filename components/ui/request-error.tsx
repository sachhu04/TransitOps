import { Button } from './button';

export function RequestError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3 text-sm">
      <p role="alert">{message}</p>
      <Button type="button" variant="outline" size="sm" onClick={retry}>
        Retry
      </Button>
    </div>
  );
}
