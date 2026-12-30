import { useEffect, useState } from 'react';
import { api } from './types';
import { parseTags } from './media-utils.mjs';
import { TagInput } from './tag-input';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from './components/ui/dialog';

type TaggedItem = {
  id: string;
  name: string;
  tags?: string[];
  readOnly?: boolean;
};
// Edits one item's tags. Used by the item menu on Slides, Playlists and Media.
export function SlideTagsDialog({
  slide,
  kind = 'slides',
  existingTags,
  onClose,
  onChanged,
}: {
  slide: TaggedItem | null;
  kind?: 'slides' | 'playlists' | 'assets';
  existingTags: string[];
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [tags, setTags] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    setTags(slide?.tags?.join(', ') || '');
    setError('');
  }, [slide]);
  return (
    <Dialog open={!!slide} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="of-modal">
        <DialogTitle>Tags: {slide?.name}</DialogTitle>
        <DialogDescription>
          {slide?.readOnly
            ? 'You can view these tags.'
            : 'Choose existing tags or enter new tags.'}
        </DialogDescription>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!slide || slide.readOnly) return;
            const next = parseTags(tags);
            setBusy(true);
            setError('');
            void (async () => {
              try {
                await api(`/api/organization/${kind}`, 'POST', {
                  ids: [slide.id],
                  addTags: next,
                  removeTags: (slide.tags || []).filter(
                    (tag) => !next.includes(tag),
                  ),
                });
                await onChanged();
                onClose();
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            })();
          }}
        >
          <TagInput
            label="Tags"
            existingLabel="Choose existing tags"
            existingTags={existingTags}
            value={tags}
            onChange={setTags}
            disabled={busy || !!slide?.readOnly}
          />
          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <button type="button" disabled={busy} onClick={onClose}>
              {slide?.readOnly ? 'Close' : 'Cancel'}
            </button>
            {!slide?.readOnly && (
              <button className="primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save tags'}
              </button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
