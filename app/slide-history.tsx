import { useEffect, useState } from 'react';
import { api } from './types';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from './components/ui/dialog';

type Event = {
  sequence: number;
  createdAt: string;
  actorName: string;
  type: string;
  slideId: string;
  slideName: string;
  playlistName?: string;
  summary: string;
  count?: number;
};
type Page = { entries: Event[]; nextCursor: number | null };

// Admin-only readable history of slides: who created, edited, deleted, shared
// or added/removed one from a playlist. Pass a slide to scope it to that slide.
export function SlideHistoryDialog({
  open,
  slide,
  onClose,
}: {
  open: boolean;
  slide: { id: string; name: string } | null;
  onClose: () => void;
}) {
  const [page, setPage] = useState<Page>({ entries: [], nextCursor: null });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const query = slide ? `slideId=${encodeURIComponent(slide.id)}` : '';
  useEffect(() => {
    if (!open) return;
    let stale = false;
    setBusy(true);
    setError('');
    setPage({ entries: [], nextCursor: null });
    api<Page>(`/api/audit/slides?${query}`)
      .then((next) => !stale && setPage(next))
      .catch((e) => !stale && setError((e as Error).message))
      .finally(() => !stale && setBusy(false));
    return () => {
      stale = true;
    };
  }, [open, query]);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="of-modal" size="standard">
        <DialogTitle>
          {slide ? `History: ${slide.name}` : 'Slide history'}
        </DialogTitle>
        <DialogDescription>
          Who created, edited, shared, deleted, or added or removed
          {slide ? ' this slide' : ' slides'} from playlists. Times are UTC.
          History starts when this version is installed.
        </DialogDescription>
        {error && (
          <p role="alert" className="inline-error">
            {error}
          </p>
        )}
        <ul className="slide-history-list">
          {page.entries.map((entry) => (
            <li key={entry.sequence}>
              <strong>{entry.actorName}</strong> · {entry.summary}
              {entry.count && entry.count > 1 ? ` (${entry.count} saves)` : ''}
              {!slide && (
                <>
                  {' '}
                  on <em>{entry.slideName}</em>
                </>
              )}
              <small style={{ display: 'block' }}>{entry.createdAt}</small>
            </li>
          ))}
        </ul>
        {busy && <p>Loading history…</p>}
        {!busy && !error && !page.entries.length && (
          <p>No slide changes have been recorded yet.</p>
        )}
        {page.nextCursor && (
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const next = await api<Page>(
                  `/api/audit/slides?${query}&before=${page.nextCursor}`,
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
