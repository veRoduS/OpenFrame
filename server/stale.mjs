// Stale content report for admins: slides, playlists and media that are not in
// use and either were never used (and are at least a week old) or stopped
// being used more than 90 days ago. "In use" means:
//   slide    – in a playlist (draft items or published snapshot)
//   playlist – assigned to a screen, or the master of a fork
//   media    – placed on a slide (or in a published playlist snapshot)
// When something stopped being used is read from the audit log.
export const NEVER_USED_DAYS = 7;
export const REMOVED_DAYS = 90;
const day = 24 * 60 * 60 * 1000;

const playlistSlideIds = (p) => [
  ...(p?.items || []).map((i) => i.slideId),
  ...(p?.published?.items || []).map((i) => i.slide?.id),
];
const slideAssetIds = (s) => (s?.layers || []).flatMap((l) => [l.assetId]);
const playlistAssetIds = (p) => [
  ...(p?.published?.items || []).flatMap((i) => slideAssetIds(i.slide)),
  ...(p?.published?.assets || []).map((a) =>
    typeof a === 'string' ? a : a?.id,
  ),
];
// What a record uses: { slide: [...], playlist: [...], asset: [...] }.
function uses(kind, body) {
  if (!body) return { slide: [], playlist: [], asset: [] };
  if (kind === 'playlist')
    return {
      slide: playlistSlideIds(body),
      playlist: [body.fork?.masterId],
      asset: playlistAssetIds(body),
    };
  if (kind === 'slide')
    return { slide: [], playlist: [], asset: slideAssetIds(body) };
  if (kind === 'device')
    return { slide: [], playlist: [body.playlistId], asset: [] };
  return { slide: [], playlist: [], asset: [] };
}

export function staleReport(db, now = Date.now()) {
  const records = db
    .prepare(
      "SELECT kind,id,body FROM records WHERE kind IN ('slide','playlist','device','asset')",
    )
    .all()
    .map((r) => ({ kind: r.kind, id: r.id, body: JSON.parse(r.body) }));
  const inUse = { slide: new Set(), playlist: new Set(), asset: new Set() };
  for (const r of records) {
    const used = uses(r.kind, r.body);
    for (const kind of Object.keys(inUse))
      for (const id of used[kind]) if (id && id !== r.id) inUse[kind].add(id);
  }
  // Walk the audit log once: note when each record was created and the last
  // time something stopped using each item.
  const created = new Map();
  const lastRemoved = new Map();
  const parse = (json) => {
    if (!json) return null;
    try {
      const row = JSON.parse(json);
      return typeof row.body === 'string' ? JSON.parse(row.body) : row.body;
    } catch {
      return null;
    }
  };
  const rows = db
    .prepare(
      "SELECT createdAt,resourceKind,resourceId,beforeJson,afterJson FROM app_audit WHERE tableName='records' AND resourceKind IN ('slide','playlist','device','asset') ORDER BY sequence",
    )
    .iterate();
  for (const row of rows) {
    if (!row.beforeJson && !created.has(row.resourceId))
      created.set(row.resourceId, row.createdAt);
    if (!row.beforeJson || row.resourceKind === 'asset') continue;
    const before = uses(row.resourceKind, parse(row.beforeJson));
    const after = uses(row.resourceKind, parse(row.afterJson));
    for (const kind of Object.keys(before)) {
      const still = new Set(after[kind]);
      for (const id of before[kind])
        if (id && !still.has(id)) lastRemoved.set(id, row.createdAt);
    }
  }
  const items = [];
  for (const r of records) {
    if (r.kind === 'device' || inUse[r.kind].has(r.id)) continue;
    if (r.kind === 'asset' && r.body.hidden) continue; // Belongs to its slide.
    const removedAt = lastRemoved.get(r.id);
    if (removedAt) {
      if (now - Date.parse(removedAt) >= REMOVED_DAYS * day)
        items.push({ reason: 'removed', since: removedAt });
      else continue;
    } else {
      // Without a creation record, the last edit is a safe lower bound on age.
      const since = r.body.createdAt || created.get(r.id) || r.body.updatedAt;
      if (since && now - Date.parse(since) < NEVER_USED_DAYS * day) continue;
      items.push({ reason: 'never-used', since: since || null });
    }
    Object.assign(items.at(-1), {
      kind: r.kind === 'asset' ? 'media' : r.kind,
      id: r.id,
      name: r.body.name || 'Untitled',
      ...(r.kind === 'asset'
        ? {
            url: r.body.poster?.url || r.body.url,
            mediaKind: r.body.kind || 'image',
          }
        : {}),
    });
  }
  items.sort((a, b) => String(a.since).localeCompare(String(b.since)));
  return {
    generatedAt: new Date(now).toISOString(),
    neverUsedDays: NEVER_USED_DAYS,
    removedDays: REMOVED_DAYS,
    items,
  };
}

export function mountStale(app, { db, administrator }) {
  app.get('/api/stale', administrator, (_req, res) =>
    res.json(staleReport(db)),
  );
}
