import { useEffect, useState } from 'react';
import { Images, LayoutTemplate, ListVideo, RefreshCw } from 'lucide-react';
import { api } from './types';
import { formatCentral } from './central-time';

type StaleItem = {
  kind: 'slide' | 'playlist' | 'media';
  id: string;
  name: string;
  reason: 'never-used' | 'removed';
  since: string | null;
  url?: string;
  mediaKind?: string;
};
type Report = {
  generatedAt: string;
  neverUsedDays: number;
  removedDays: number;
  items: StaleItem[];
};

const sections = [
  {
    kind: 'slide',
    title: 'Slides',
    icon: LayoutTemplate,
    unused: 'Not in any playlist',
  },
  {
    kind: 'playlist',
    title: 'Playlists',
    icon: ListVideo,
    unused: 'Not assigned to any screen',
  },
  { kind: 'media', title: 'Media', icon: Images, unused: 'Not on any slide' },
] as const;

const days = (iso: string) =>
  Math.floor((Date.now() - Date.parse(iso)) / (24 * 60 * 60 * 1000));

// Admin report of content nobody is using, so it can be reviewed and cleaned
// up. It only lists items; opening or deleting them uses the normal screens.
export function StaleContent({
  onOpen,
}: {
  onOpen: (item: StaleItem) => void;
}) {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  async function load() {
    setLoading(true);
    setError('');
    try {
      setReport(await api<Report>('/api/stale'));
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <div className="stale-content">
      <div className="stale-intro">
        <p>
          Content is stale when it was never used and is at least{' '}
          {report?.neverUsedDays ?? 7} days old, or when it stopped being used
          more than {report?.removedDays ?? 90} days ago. Imported PowerPoint
          pictures are not listed; they are removed with their slide.
        </p>
        <button type="button" disabled={loading} onClick={() => void load()}>
          <RefreshCw size={16} />
          {loading ? 'Checking…' : 'Refresh'}
        </button>
      </div>
      {error && (
        <p role="alert" className="inline-error">
          {error}
        </p>
      )}
      {report &&
        sections.map((section) => {
          const items = report.items.filter((i) => i.kind === section.kind);
          return (
            <section key={section.kind} className="stale-section">
              <h2>
                <section.icon size={18} />
                {section.title} <small>{items.length}</small>
              </h2>
              {items.length ? (
                <ul className="stale-list">
                  {items.map((item) => (
                    <li key={item.id}>
                      {item.kind === 'media' && item.url && (
                        <img
                          src={item.url}
                          alt=""
                          loading="lazy"
                          className="stale-thumb"
                        />
                      )}
                      <span className="stale-name">
                        <strong>{item.name}</strong>
                        <small>
                          {item.reason === 'removed'
                            ? `Removed from use ${item.since ? `${days(item.since)} days ago (${formatCentral(item.since)})` : ''}`
                            : `${section.unused}${item.since ? ` · created ${days(item.since)} days ago (${formatCentral(item.since)})` : ''}`}
                        </small>
                      </span>
                      <span
                        className={`stale-reason ${item.reason}`}
                        title={
                          item.reason === 'removed'
                            ? 'Was used, then removed'
                            : 'Never used'
                        }
                      >
                        {item.reason === 'removed' ? 'Removed' : 'Never used'}
                      </span>
                      <button type="button" onClick={() => onOpen(item)}>
                        Open
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="stale-empty">Nothing stale.</p>
              )}
            </section>
          );
        })}
    </div>
  );
}
export type { StaleItem };
