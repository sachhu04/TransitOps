import { useState, type FormEvent } from 'react';
import useSWR from 'swr';
import { fetchJson } from '@/lib/api-client';
import type { ShiftNoteRecord } from '@/lib/operations-types';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RequestError } from '@/components/ui/request-error';
import { formatTimestamp } from './format';

const maxLength = 1000;

export function ShiftNotes() {
  const {
    data: notes,
    error,
    isLoading,
    mutate,
  } = useSWR<ShiftNoteRecord[]>('/api/notes', fetchJson);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [saved, setSaved] = useState(false);

  async function postNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim() || saving) return;
    setSaving(true);
    setSubmitError('');
    setSaved(false);
    try {
      const response = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: draft.trim() }),
      });
      if (!response.ok) {
        setSubmitError('Could not post your note. Try again.');
        return;
      }
      const note: ShiftNoteRecord = await response.json();
      await mutate((current) => [note, ...(current ?? [])].slice(0, 10), { revalidate: false });
      setDraft('');
      setSaved(true);
    } catch {
      setSubmitError('Could not post your note. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="shift-notes-heading" className="rounded-xl border bg-card">
      <div className="border-b px-4 py-4 sm:px-5">
        <h2 id="shift-notes-heading" className="font-semibold">
          Shift notes
        </h2>
      </div>
      <form onSubmit={postNote} className="space-y-2 px-4 py-4 sm:px-5">
        <Label htmlFor="shift-note">Note for the next shift</Label>
        <Textarea
          id="shift-note"
          name="note"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            setSaved(false);
          }}
          maxLength={maxLength}
          rows={3}
          readOnly={saving}
          className="min-h-20 resize-y bg-background"
          placeholder="Example: Truck MH12AB1234 is due back at 18:00."
        />
        {submitError && (
          <p role="alert" className="text-sm text-destructive">
            {submitError}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {saved ? (
            <p role="status" className="text-sm text-muted-foreground">
              Note posted.
            </p>
          ) : (
            <span className="text-xs tabular-nums text-muted-foreground">
              {draft.length}/{maxLength}
            </span>
          )}
          <Button type="submit" size="sm" className="h-9" disabled={saving || !draft.trim()}>
            {saving ? 'Posting…' : 'Post note'}
          </Button>
        </div>
      </form>
      <div className="border-t px-4 py-4 sm:px-5">
        {error ? (
          <RequestError message="Could not load shift notes." retry={() => void mutate()} />
        ) : isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading shift notes…
          </p>
        ) : !notes?.length ? (
          <p className="text-sm text-muted-foreground">No shift notes yet.</p>
        ) : (
          <ul className="divide-y">
            {notes.map((note) => (
              <li key={note.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                <p className="text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {note.content}
                </p>
                <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                  <span className="font-medium">{note.authorName}</span>
                  <time dateTime={note.createdAt}>{formatTimestamp(note.createdAt)}</time>
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
