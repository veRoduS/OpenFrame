import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Images,
  LayoutTemplate,
  ListVideo,
  Monitor,
  Search,
} from 'lucide-react';
import type { Library } from './types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from './components/ui/dialog';

export type SearchHit = {
  kind: 'slide' | 'playlist' | 'screen' | 'media';
  id: string;
  name: string;
  detail: string;
};
const icons = {
  slide: LayoutTemplate,
  playlist: ListVideo,
  screen: Monitor,
  media: Images,
};
const kindLabel = {
  slide: 'Slide',
  playlist: 'Playlist',
  screen: 'Screen',
  media: 'Media',
};

// Cmd+K / Ctrl+K: find any slide, playlist, screen or media file by name or tag.
export function GlobalSearch({
  library,
  open,
  onOpenChange,
  onChoose,
}: {
  library: Library;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChoose: (hit: SearchHit) => void;
}) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
    }
  }, [open]);
  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const match = (name: string, tags?: string[]) =>
      name.toLowerCase().includes(q) ||
      (tags || []).some((tag) => tag.toLowerCase().includes(q));
    const all: SearchHit[] = [
      ...library.slides
        .filter((s) => match(s.name, s.tags))
        .map((s) => ({
          kind: 'slide' as const,
          id: s.id,
          name: s.name,
          detail: `${s.width} × ${s.height}`,
        })),
      ...library.playlists
        .filter((p) => match(p.name, p.tags))
        .map((p) => ({
          kind: 'playlist' as const,
          id: p.id,
          name: p.name,
          detail: `${p.items.length} slides`,
        })),
      ...library.devices
        .filter((d) => match(d.name))
        .map((d) => ({
          kind: 'screen' as const,
          id: d.id,
          name: d.name,
          detail: d.approved ? 'Screen' : 'Awaiting approval',
        })),
      ...library.assets
        .filter((a) => !a.hidden && match(a.name, a.tags))
        .map((a) => ({
          kind: 'media' as const,
          id: a.id,
          name: a.name,
          detail: a.kind === 'video' ? 'Video' : 'Image',
        })),
    ];
    // Names that start with the query rank first.
    return all
      .sort(
        (a, b) =>
          Number(!a.name.toLowerCase().startsWith(q)) -
          Number(!b.name.toLowerCase().startsWith(q)),
      )
      .slice(0, 12);
  }, [library, query]);
  const choose = (hit: SearchHit | undefined) => {
    if (!hit) return;
    onOpenChange(false);
    onChoose(hit);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="of-modal global-search"
        size="standard"
        initialFocus={input}
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Search everything</DialogTitle>
        <DialogDescription className="sr-only">
          Find slides, playlists, screens and media by name or tag.
        </DialogDescription>
        <label className="global-search-field">
          <Search size={18} aria-hidden="true" />
          <input
            ref={input}
            type="search"
            aria-label="Search everything"
            placeholder="Search slides, playlists, screens and media"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((i) => Math.min(hits.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                choose(hits[active]);
              }
            }}
          />
          <kbd>Esc</kbd>
        </label>
        <ul aria-label="Results" className="global-search-results">
          {hits.map((hit, index) => {
            const Icon = icons[hit.kind];
            return (
              <li key={`${hit.kind}-${hit.id}`}>
                <button
                  type="button"
                  aria-current={index === active ? 'true' : undefined}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(hit)}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>
                    <strong>{hit.name}</strong>
                    <small>
                      {kindLabel[hit.kind]} · {hit.detail}
                    </small>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {query.trim() && !hits.length && (
          <p className="global-search-empty">Nothing matches “{query}”.</p>
        )}
        {!query.trim() && (
          <p className="global-search-empty">
            Type a name or tag. Use ↑ ↓ to move and Enter to open.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
