// A two-week view of when scheduled slides in a playlist are on screen.
// Days are counted in US Central time, like every other time in the app.

const dayMs = 24 * 60 * 60 * 1000;
const days = 14;

function centralDayStart(now: number) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(now));
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value || 0);
  const sinceMidnight =
    ((get('hour') * 60 + get('minute')) * 60 + get('second')) * 1000;
  return now - sinceMidnight - (now % 1000);
}

export type ScheduleRow = {
  key: string;
  name: string;
  startsAt?: string | null;
  expiresAt?: string | null;
};

export function ScheduleCalendar({
  rows,
  now,
}: {
  rows: ScheduleRow[];
  now: number;
}) {
  const start = centralDayStart(now);
  const end = start + days * dayMs;
  const dayLabels = Array.from({ length: days }, (_, index) => {
    const at = new Date(start + index * dayMs + dayMs / 2);
    return {
      weekday: at.toLocaleDateString('en-US', {
        timeZone: 'America/Chicago',
        weekday: 'narrow',
      }),
      day: at.toLocaleDateString('en-US', {
        timeZone: 'America/Chicago',
        day: 'numeric',
      }),
      full: at.toLocaleDateString('en-US', {
        timeZone: 'America/Chicago',
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      }),
    };
  });
  const percent = (value: number) =>
    `${(Math.min(Math.max(value - start, 0), end - start) / (end - start)) * 100}%`;
  const describe = (row: ScheduleRow) => {
    const format = (iso: string) =>
      new Date(iso).toLocaleString('en-US', {
        timeZone: 'America/Chicago',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    if (row.startsAt && row.expiresAt)
      return `${format(row.startsAt)} to ${format(row.expiresAt)}`;
    if (row.startsAt) return `From ${format(row.startsAt)}`;
    if (row.expiresAt) return `Until ${format(row.expiresAt)}`;
    return 'Always';
  };
  return (
    <figure className="schedule-calendar" aria-label="Schedule, next 14 days">
      <div className="schedule-calendar-row schedule-calendar-head">
        <span>Slide</span>
        <div className="schedule-calendar-days">
          {dayLabels.map((label, index) => (
            <span
              key={index}
              title={label.full}
              className={index === 0 ? 'is-today' : undefined}
            >
              <small>{label.weekday}</small>
              {label.day}
            </span>
          ))}
        </div>
      </div>
      {rows.map((row) => {
        const from = row.startsAt ? Date.parse(row.startsAt) : start;
        const to = row.expiresAt ? Date.parse(row.expiresAt) : end;
        const visible = to > start && from < end;
        return (
          <div className="schedule-calendar-row" key={row.key}>
            <span title={row.name}>{row.name}</span>
            <div className="schedule-calendar-track">
              {visible ? (
                <span
                  className="schedule-calendar-bar"
                  style={{
                    left: percent(from),
                    width: `calc(${percent(to)} - ${percent(from)})`,
                  }}
                  title={describe(row)}
                />
              ) : (
                <em>{to <= start ? 'Ended' : 'Starts later'}</em>
              )}
              <span className="sr-only">{describe(row)}</span>
            </div>
          </div>
        );
      })}
      <span
        className="schedule-calendar-now"
        style={{
          left: `calc(14px + var(--schedule-label) + (100% - 28px - var(--schedule-label)) * ${(now - start) / (end - start)})`,
        }}
        aria-hidden="true"
      />
    </figure>
  );
}
