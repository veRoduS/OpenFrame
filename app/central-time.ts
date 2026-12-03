// The server runs on US Central time (Minneapolis), so history shows that
// zone regardless of the viewer's device settings, e.g. "Dec 3, 2026, 11:12 AM CST".
const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});
export function formatCentral(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : formatter.format(date);
}
