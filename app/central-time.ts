// The server runs on US Central time (Minneapolis), so every timestamp in the
// app (history, publish times, heartbeats, API keys) shows that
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
const dateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});
// Date-only form of the same zone, e.g. "Dec 3, 2026".
export function formatCentralDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateFormatter.format(date);
}
// "just now", "5 min ago", "3 hr ago", then the Central date for older times.
export function formatAgo(iso: string, now = Date.now()): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return iso;
  const minutes = Math.round((now - then) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return formatCentral(iso);
}

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});
function centralWallTime(ms: number) {
  const parts = Object.fromEntries(
    partsFormatter.formatToParts(new Date(ms)).map((p) => [p.type, p.value]),
  );
  return Date.UTC(
    +parts.year,
    +parts.month - 1,
    +parts.day,
    +parts.hour,
    +parts.minute,
  );
}
// "2026-12-03T11:12" typed as Central wall time → UTC ISO string.
export function centralInputToIso(value: string, endOfMinute = false) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return '';
  const wall = Date.UTC(
    +match[1],
    +match[2] - 1,
    +match[3],
    +match[4],
    +match[5],
  );
  let utc = wall + (wall - centralWallTime(wall));
  utc += wall - centralWallTime(utc);
  return new Date(utc + (endOfMinute ? 59999 : 0)).toISOString();
}
// The reverse, for showing a stored UTC time in a Central datetime input.
export function isoToCentralInput(iso: string) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Date(centralWallTime(ms)).toISOString().slice(0, 16);
}
