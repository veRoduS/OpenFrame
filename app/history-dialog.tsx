import { useEffect, useState } from 'react';
import { api } from './types';
import { formatCentral } from './central-time';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from './components/ui/dialog';

export type HistoryKind = 'slide' | 'playlist' | 'device';
type Event = {
  sequence: number;
  createdAt: string;
  actorName: string;
  type: string;
  itemId: string;
  itemName: string;
  summary: string;
  count?: number;
};
type Page = { entries: Event[]; nextCursor: number | null };

const words: Record<HistoryKind, { all: string; one: string; about: string }> =
  {
    slide: {
      all: 'Slide history',
      one: 'slide',
      about:
        'Who created, edited, shared, deleted, or added or removed a slide from playlists.',
    },
    playlist: {
      all: 'Playlist history',
      one: 'playlist',
      about:
        'Who created, edited, published, shared or deleted a playlist, and which slides they added or removed.',
    },
    device: {
      all: 'Screen history',
      one: 'screen',
      about:
        'Who added, renamed, approved, moved or removed a screen, changed its playlist, or sent it a refresh or restart.',
    },
  };

// Admin-only readable history. Pass an item to scope it to that one item.
export function HistoryDialog({
  open,
  kind,
  item,
  onClose,
}: {
  open: boolean;
  kind: HistoryKind;
  item: { id: string; name: string } | null;
  onClose: () => void;
}) {
  const [page, setPage] = useState<Page>({ entries: [], nextCursor: null });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const query = `kind=${kind}${item ? `&id=${encodeURIComponent(item.id)}` : ''}`;
  useEffect(() => {
    if (!open) return;
    let stale = false;
    setBusy(true);
    setError('');
    setPage({ entries: [], nextCursor: null });
    api<Page>(`/api/audit/history?${query}`)
      .then((next) => !stale && setPage(next))
      .catch((e) => !stale && setError((e as Error).message))
      .finally(() => !stale && setBusy(false));
    return () => {
      stale = true;
    };
  }, [open, query]);
  const text = words[kind];
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="of-modal" size="standard">
        <DialogTitle>{item ? `History: ${item.name}` : text.all}</DialogTitle>
        <DialogDescription>
          {text.about} Times are US Central. History starts when this version
          was installed.
        </DialogDescription>
        {error && (
          <p role="alert" className="inline-error">
            {error}
          </p>
        )}
        <ul className="history-list">
          {page.entries.map((entry) => (
            <li key={`${entry.sequence}-${entry.type}-${entry.summary}`}>
              <div className="history-line">
                <strong>{entry.actorName}</strong>
                <time dateTime={entry.createdAt}>
                  {formatCentral(entry.createdAt)}
                </time>
              </div>
              <div>
                {entry.summary}
                {entry.count && entry.count > 1
                  ? ` (${entry.count} saves)`
                  : ''}
                {!item && (
                  <>
                    {' '}
                    · <em>{entry.itemName}</em>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
        {busy && <p>Loading history…</p>}
        {!busy && !error && !page.entries.length && (
          <p>No changes have been recorded yet.</p>
        )}
        {page.nextCursor && (
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const next = await api<Page>(
                  `/api/audit/history?${query}&before=${page.nextCursor}`,
                );
                setPage({
                  entries: [...page.entries, ...next.entries],
                  nextCursor: next.nextCursor,
                });
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Load older changes
          </button>
        )}
      </DialogContent>
    </Dialog>
  );
}
