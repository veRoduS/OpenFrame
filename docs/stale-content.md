# Stale content

Admins have a **Stale content** page in the sidebar that lists slides, playlists
and media nobody is using, so the library can be reviewed and tidied.

An item is **stale** when it is not in use and either:

1. **Never used**: it has never been used and is at least 7 days old, or
2. **Removed**: it was used, then removed, more than 90 days ago.

"In use" means:

- **Slide**: in a playlist (its draft or its published version).
- **Playlist**: assigned to a screen, or the master of a linked playlist.
- **Media**: placed on a slide, or in a published playlist.

Each row shows why it is listed and since when (in US Central time), with an
**Open** button: slides and playlists open in their editor, and media opens the
Media page filtered by name. Nothing is deleted automatically; delete from the
normal pages after review. Pictures created by a PowerPoint import are never
listed, because they are deleted with their slide.

The removal date comes from the audit log, which starts when the server first
ran a version with audit history. Something removed before then counts as
never used. Slides and playlists record no creation date, so their age is taken
from the audit log or, failing that, their last edit, which can only make them
look newer.

API: `GET /api/stale` (admin only) returns `{ generatedAt, neverUsedDays,
removedDays, items: [{ kind: 'slide'|'playlist'|'media', id, name, reason:
'never-used'|'removed', since }] }`.
