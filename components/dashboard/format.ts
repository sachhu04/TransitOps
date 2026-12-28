const timestamp = new Intl.DateTimeFormat('en-IN', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export function formatTimestamp(value: string) {
  return timestamp.format(new Date(value));
}
