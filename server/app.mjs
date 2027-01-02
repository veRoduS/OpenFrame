import { mountStale } from './stale.mjs';
import { createAudit } from './audit.mjs';
import {
  mountSites,
  grantScreenSiteAccess,
  requireActiveSite,
  siteByNumber,
  siteMember,
  siteNumberSchema,
  siteTransaction,
  auditSite,
} from './sites.mjs';
import { mountSiteTransfers, supportsSiteVersion } from './site-transfers.mjs';
import { mountDataFeeds, feedMetadata, feedIds } from './data-feeds.mjs';
import { composeFork, identifyEntries } from './playlist-forks.mjs';
import { publicationState } from './publication-state.mjs';
import { trackStarterText, removeUntouchedStarter } from './starter-text.mjs';
import { mountLibraryOrganization } from './library-organization.mjs';
import { createStockCache, stockSymbols } from './stocks.mjs';
import express from 'express';
import { createAccounts } from './accounts.mjs';
import { mountAndroidReleases } from './android-releases.mjs';
import { mountScreenSetup } from './screen-setup.mjs';
import { mountManagedVpn } from './managed-vpn.mjs';
import { mountRecovery } from './recovery.mjs';
import { createWeatherCache } from './weather.mjs';
import { createZipLookup } from './zip.mjs';
import { mountVideos } from './video.mjs';
import packageInfo from '../package.json' with { type: 'json' };
import multer from 'multer';
import { convertPptx } from './pptx-import.mjs';
import sharp from 'sharp';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  slideSchema,
  playlistSchema,
  deviceSchema,
  assetPatchSchema,
  assetBatchSchema,
  folderSchema,
} from './schema.mjs';

const hash = (value) => createHash('sha256').update(value).digest('hex');
const { version } = packageInfo;
const secret = () => randomBytes(32).toString('hex');
const fail = (status, message) => Object.assign(new Error(message), { status });
// Standard copies fit 1920 px; 4K slides can also send a 3840 px copy to 4K screens.
const IMAGE_LONG_SIDE = 1920;
const IMAGE_UHD_LONG_SIDE = 3840;
/** Every media file an asset owns: the file itself, a video poster and any 4K copy. */
const assetFiles = (asset) =>
  [asset.filename, asset.poster?.filename, asset.uhd?.filename].filter(Boolean);

export function createApp({
  dataDir = process.env.DATA_DIR || './data',
  managedVpnTransport,
  weatherFetch,
  stockFetch,
  stockNow,
  zipFetch,
  androidReleaseDir,
  androidReleaseSource = process.env.ANDROID_RELEASE_SOURCE ||
    (androidReleaseDir || process.env.ANDROID_RELEASE_DIR ? 'local' : 'github'),
  androidReleaseFetch,
  androidReleaseNow,
  videoProcessor,
} = {}) {
  const root = path.resolve(dataDir);
  mkdirSync(path.join(root, 'media'), { recursive: true });
  const db = new DatabaseSync(path.join(root, 'openframe.sqlite'));
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS records (kind TEXT NOT NULL, id TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(kind,id));
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS custom_fonts (id TEXT PRIMARY KEY, family TEXT NOT NULL COLLATE NOCASE UNIQUE, filename TEXT NOT NULL UNIQUE, format TEXT NOT NULL, bytes INTEGER NOT NULL, sha256 TEXT NOT NULL);`);
  const accounts = createAccounts(db);
  const allRecords = (kind) =>
    db
      .prepare('SELECT body FROM records WHERE kind=?')
      .all(kind)
      .map((r) => JSON.parse(r.body));
  // Stable entry IDs are metadata only; existing player publications remain untouched.
  for (const p of allRecords('playlist')) {
    p.items = identifyEntries(p.items);
    if (p.published && !p.publishedEntries)
      p.publishedEntries = p.published.items.map((entry, index) => ({
        id:
          p.items[index]?.slideId === entry.slide.id
            ? p.items[index].id
            : randomUUID(),
        slideId: entry.slide.id,
        duration: entry.duration,
        startsAt: entry.startsAt,
        expiresAt: entry.expiresAt,
        scheduleEnabled: entry.scheduleEnabled,
      }));
    db.prepare("UPDATE records SET body=? WHERE kind='playlist' AND id=?").run(
      JSON.stringify(p),
      p.id,
    );
  }
  const weather = createWeatherCache({ db, fetcher: weatherFetch });
  const zipLookup = createZipLookup({ fetcher: zipFetch });
  const list = (kind) =>
    db
      .prepare('SELECT body FROM records WHERE kind=? ORDER BY rowid DESC')
      .all(kind)
      .map((r) => JSON.parse(r.body))
      .filter((r) => accounts.allowed(kind, r.id));
  const get = (kind, id) => {
    if (!accounts.allowed(kind, id)) return null;
    const r = db
      .prepare('SELECT body FROM records WHERE kind=? AND id=?')
      .get(kind, id);
    return r ? JSON.parse(r.body) : null;
  };
  const put = (kind, item) => {
    if (kind === 'playlist' && item.fork) {
      try {
        item = {
          ...item,
          items: composeFork(
            item,
            allRecords('playlist').find((p) => p.id === item.fork.masterId),
          ),
        };
      } catch (error) {
        throw fail(409, error.message);
      }
    }
    const exists = db
      .prepare('SELECT 1 FROM records WHERE kind=? AND id=?')
      .get(kind, item.id);
    if (exists && !accounts.allowed(kind, item.id))
      throw fail(404, 'Not found');
    const state = accounts.context.getStore();
    if (
      exists &&
      state?.user &&
      [
        'slide',
        'playlist',
        'slide-folder',
        'playlist-folder',
        'data-feed',
      ].includes(kind) &&
      !accounts.canEdit(state.user, kind, item.id)
    )
      throw fail(403, 'Edit permission required');
    if (
      [
        'slide',
        'playlist',
        'slide-folder',
        'playlist-folder',
        'data-feed',
      ].includes(kind) &&
      item.managingGroupId !== undefined
    ) {
      const groupId = item.managingGroupId;
      const changed =
        !exists ||
        groupId !==
          (db
            .prepare(
              'SELECT groupId FROM resource_management WHERE kind=? AND id=?',
            )
            .get(kind, item.id)?.groupId || null);
      if (
        exists &&
        state?.user &&
        changed &&
        !canShare(state.user, kind, item.id)
      )
        throw fail(
          403,
          'Only the managing group or admin can change management',
        );
      if (
        groupId &&
        (!db.prepare('SELECT id FROM groups WHERE id=?').get(groupId) ||
          (changed &&
            state?.user &&
            state.user.role !== 'admin' &&
            !db
              .prepare('SELECT 1 FROM memberships WHERE userId=? AND groupId=?')
              .get(state?.user?.id || '', groupId)))
      )
        throw fail(403, 'Direct membership in the managing group required');
    }
    if (state && ['slide', 'playlist', 'device', 'asset'].includes(kind)) {
      const audiences = db
        .prepare(
          'SELECT userId,groupId FROM resource_grants WHERE kind=? AND id=?',
        )
        .all(kind, item.id);
      const ownerId = db
        .prepare('SELECT ownerId FROM resource_access WHERE kind=? AND id=?')
        .get(kind, item.id)?.ownerId;
      const managingGroup =
        item.managingGroupId !== undefined
          ? item.managingGroupId
          : db
              .prepare(
                'SELECT groupId FROM resource_management WHERE kind=? AND id=?',
              )
              .get(kind, item.id)?.groupId;
      if (managingGroup) audiences.push({ userId: '', groupId: managingGroup });
      if (ownerId && !managingGroup)
        audiences.push({ userId: ownerId, groupId: '' });
      if (!exists && state.groupId)
        audiences.push({ userId: '', groupId: state.groupId });
      for (const [childKind, childId] of dependencies(kind, item)) {
        if (childKind === 'asset') continue;
        if (!accounts.allowed(childKind, childId))
          throw fail(404, 'Referenced item not found');
        for (const audience of audiences) {
          const granted = audience.userId
            ? accounts.can(
                db
                  .prepare('SELECT * FROM users WHERE id=?')
                  .get(audience.userId),
                childKind,
                childId,
              )
            : accounts.groupCan(audience.groupId, childKind, childId);
          if (!granted)
            throw fail(
              409,
              'Share the referenced content with the owner and all recipients first',
            );
        }
      }
    }
    db.exec('SAVEPOINT resource_write');
    try {
      if (!exists) accounts.created(kind, item.id);
      if (
        [
          'slide',
          'playlist',
          'slide-folder',
          'playlist-folder',
          'data-feed',
        ].includes(kind) &&
        item.managingGroupId !== undefined
      ) {
        db.prepare('DELETE FROM resource_management WHERE kind=? AND id=?').run(
          kind,
          item.id,
        );
        if (item.managingGroupId)
          db.prepare('INSERT INTO resource_management VALUES (?,?,?)').run(
            kind,
            item.id,
            item.managingGroupId,
          );
      }
      db.prepare('INSERT OR REPLACE INTO records VALUES (?,?,?)').run(
        kind,
        item.id,
        JSON.stringify(item),
      );
      db.exec('RELEASE resource_write');
    } catch (error) {
      db.exec('ROLLBACK TO resource_write; RELEASE resource_write');
      throw error;
    }
    return item;
  };
  const remove = (kind, id) => {
    db.prepare('DELETE FROM records WHERE kind=? AND id=?').run(kind, id);
    db.prepare('DELETE FROM resource_public WHERE kind=? AND id=?').run(
      kind,
      id,
    );
  };
  const requireRecord = (kind, id) => {
    const record = get(kind, id);
    if (!record) throw fail(404, 'Not found');
    return record;
  };
  const requireEditable = (kind, id) => {
    const item = requireRecord(kind, id);
    const user = accounts.context.getStore()?.user;
    if (user && !accounts.canEdit(user, kind, id))
      throw fail(403, 'Edit permission required');
    return item;
  };
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'same-origin');
    res.set('X-Frame-Options', 'SAMEORIGIN');
    if (req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store');
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.headers.origin
    ) {
      const expected = process.env.PUBLIC_URL
        ? new URL(process.env.PUBLIC_URL).origin
        : `${req.protocol}://${req.get('host')}`;
      if (req.headers.origin !== expected)
        return res.status(403).json({
          error: 'Origin not allowed',
          ...(req.path.startsWith('/api/data-feeds')
            ? { code: 'REQUEST_FAILED' }
            : {}),
        });
    }
    next();
  });
  app.use(
    '/api/data-feeds/:id/data',
    express.json({ limit: '32kb', strict: true }),
  );
  app.use(
    '/api/data-feeds/ingest',
    express.json({ limit: '32kb', strict: true }),
  );
  app.use(
    '/api/data-feeds/ingest-stores',
    express.json({ limit: '256kb', strict: true }),
  );
  app.use(express.json({ limit: '1mb' }));
  mountAndroidReleases(app, {
    source: androidReleaseSource,
    directory: path.resolve(
      androidReleaseDir ||
        process.env.ANDROID_RELEASE_DIR ||
        fileURLToPath(new URL('../outputs/android/', import.meta.url)),
    ),
    fetcher: androidReleaseFetch,
    now: androidReleaseNow,
  });
  const limits = new Map();
  function rateLimit(req, res, next) {
    const now = Date.now();
    for (const [key, value] of limits)
      if (value.until < now) limits.delete(key);
    const route =
      typeof req.route?.path === 'string'
        ? req.route.path
        : req.path.toLowerCase().replace(/\/+$/, '');
    const key = `${req.ip}:${route}`;
    const bucket = limits.get(key) || { count: 0, until: now + 60000 };
    limits.set(key, bucket);
    if (++bucket.count > 15)
      return res
        .status(429)
        .json({ error: 'Too many attempts. Try again in a minute.' });
    next();
  }
  const { admin, administrator, session } = accounts;
  const player = (req, res, next) => {
    const token = req.headers.authorization?.replace(/^Bearer /, '');
    const device =
      token && list('device').find((d) => d.tokenHash === hash(token));
    if (!device)
      return res.status(401).json({
        error: 'Device credentials invalid',
        code: 'DEVICE_CREDENTIALS_INVALID',
      });
    req.device = device;
    next();
  };
  app.get('/api/health', (req, res) => res.json({ ok: true, version }));
  const audit = createAudit(db);
  app.use((req, res, next) => audit.middleware(req, res, next));
  accounts.mount(app, rateLimit);
  mountSites(app, { db, administrator, accounts });
  mountStale(app, { db, administrator });
  const vault = mountScreenSetup(app, {
    admin: administrator,
    db,
    root,
    list,
    get,
    put,
    remove,
  });
  const stockRecord = () =>
    db
      .prepare(
        "SELECT body FROM records WHERE kind='integration' AND id='stock-provider'",
      )
      .get();
  const stockToken = () => {
    const row = stockRecord();
    return row ? vault.decrypt(JSON.parse(row.body)).token : '';
  };
  const stocks = createStockCache({
    db,
    token: stockToken,
    fetcher: stockFetch,
    now: stockNow,
  });
  app.get('/api/settings/stocks', administrator, (req, res) =>
    res.json({ configured: !!stockRecord() }),
  );
  app.put('/api/settings/stocks', administrator, (req, res) => {
    const { token } = z
      .object({
        token: z.union([
          z.literal(''),
          z
            .string()
            .trim()
            .regex(/^[A-Za-z0-9._-]{10,200}$/),
        ]),
      })
      .parse(req.body);
    if (!token)
      db.prepare(
        "DELETE FROM records WHERE kind='integration' AND id='stock-provider'",
      ).run();
    else {
      const record = {
        id: 'stock-provider',
        encrypted: vault.encrypt({ token }, 'stock-provider'),
      };
      db.prepare('INSERT OR REPLACE INTO records VALUES (?,?,?)').run(
        'integration',
        record.id,
        JSON.stringify(record),
      );
    }
    stocks.reset();
    res.json({ configured: !!token });
  });
  app.get('/api/stocks', admin, (req, res) => {
    const symbols = stockSymbols.parse(
      String(req.query.symbols || '').split(','),
    );
    res.json(
      Object.fromEntries(
        symbols.map((symbol) => [symbol, stocks.read(symbol)]),
      ),
    );
  });
  const recovery = mountRecovery(app, {
    admin,
    player,
    get,
    put,
    remove,
    vault,
  });
  const managedVpn = mountManagedVpn(app, {
    admin: administrator,
    player,
    list,
    get,
    put,
    transport: managedVpnTransport,
  });
  const publicDevice = (d) => {
    const { tokenHash: _tokenHash, ...rest } = d;
    return rest;
  };
  const publicAsset = (a) => ({
    tags: [],
    folderId: null,
    createdAt: null,
    ...a,
  });
  const grants = (kind, id) =>
    db
      .prepare(
        "SELECT g.userId,g.groupId,COALESCE(p.permission,'edit') AS permission FROM resource_grants g LEFT JOIN resource_permissions p USING(kind,id,userId,groupId) WHERE g.kind=? AND g.id=?",
      )
      .all(kind, id);
  function canShare(user, kind, id) {
    if (['folder', 'slide-folder', 'playlist-folder'].includes(kind))
      return user.role === 'admin';
    return (
      user.role === 'admin' ||
      !!db
        .prepare(
          'SELECT 1 FROM resource_management r JOIN memberships m ON m.groupId=r.groupId WHERE r.kind=? AND r.id=? AND m.userId=?',
        )
        .get(kind, id, user.id) ||
      db
        .prepare(
          'SELECT 1 FROM resource_access a WHERE kind=? AND id=? AND ownerId=? AND NOT EXISTS (SELECT 1 FROM resource_management m WHERE m.kind=a.kind AND m.id=a.id)',
        )
        .get(kind, id, user.id)
    );
  }
  function dependencies(kind, item) {
    if (kind === 'folder')
      return [
        ...allRecords('asset')
          .filter((a) => a.folderId === item.id)
          .map((a) => ['asset', a.id]),
        ...allRecords('folder')
          .filter((f) => f.parentId === item.id)
          .map((f) => ['folder', f.id]),
      ];
    if (kind === 'slide')
      return item.layers.flatMap((l) =>
        ['image', 'video'].includes(l.type) && !l.removedMedia
          ? [['asset', l.assetId]]
          : l.data?.feedId && !l.data.siteBinding
            ? [['data-feed', l.data.feedId]]
            : [],
      );
    if (kind === 'playlist')
      return [
        ...(item.fork ? [['playlist', item.fork.masterId]] : []),
        ...item.items.map((i) => ['slide', i.slideId]),
        ...(item.published?.assets || [])
          .filter((a) => !a.id.endsWith('-poster'))
          .map((a) => ['asset', a.id]),
      ];
    if (kind === 'device' && item.playlistId)
      return [['playlist', item.playlistId]];
    return [];
  }
  function grantTree(user, kind, id, target, visited = new Set()) {
    const key = `${kind}:${id}`;
    if (visited.has(key)) return;
    visited.add(key);
    const item = requireRecord(kind, id);
    const exists = grants(kind, id).some(
      (g) => g.userId === target.userId && g.groupId === target.groupId,
    );
    if (!exists && !canShare(user, kind, id))
      throw fail(
        403,
        'Only the managing group, personal owner, or admin can share this item and its contents',
      );
    if (!exists)
      db.prepare('INSERT INTO resource_grants VALUES (?,?,?,?)').run(
        kind,
        id,
        target.userId,
        target.groupId,
      );
    if (target.permission)
      db.prepare(
        'INSERT OR REPLACE INTO resource_permissions VALUES (?,?,?,?,?)',
      ).run(
        kind,
        id,
        target.userId,
        target.groupId,
        [
          'slide',
          'playlist',
          'slide-folder',
          'playlist-folder',
          'data-feed',
        ].includes(kind)
          ? target.permission
          : 'edit',
      );
    for (const [childKind, childId] of dependencies(kind, item)) {
      // Embedded media stays owned and editable only by its media audience.
      if (childKind === 'asset' && kind !== 'folder') continue;
      const alreadyVisible = target.userId
        ? accounts.can(
            db.prepare('SELECT * FROM users WHERE id=?').get(target.userId),
            childKind,
            childId,
          )
        : accounts.groupCan(target.groupId, childKind, childId);
      if (!alreadyVisible)
        grantTree(
          user,
          childKind,
          childId,
          { ...target, permission: 'view' },
          visited,
        );
    }
  }
  app.get('/api/users/:id/access', administrator, (req, res) => {
    const user = db
      .prepare('SELECT * FROM users WHERE id=?')
      .get(req.params.id);
    if (!user) throw fail(404, 'User not found');
    res.json(
      ['device', 'slide', 'playlist', 'asset', 'folder', 'data-feed'].flatMap(
        (kind) =>
          allRecords(kind).map((item) => {
            const audience = grants(kind, item.id);
            const direct = audience.some((grant) => grant.userId === user.id);
            const owner =
              !db
                .prepare(
                  'SELECT 1 FROM resource_management WHERE kind=? AND id=?',
                )
                .get(kind, item.id) &&
              db
                .prepare(
                  'SELECT ownerId FROM resource_access WHERE kind=? AND id=?',
                )
                .get(kind, item.id)?.ownerId === user.id;
            const managingGroup = db
              .prepare(
                'SELECT groupId FROM resource_management WHERE kind=? AND id=?',
              )
              .get(kind, item.id)?.groupId;
            if (
              managingGroup &&
              !audience.some((g) => g.groupId === managingGroup)
            )
              audience.push({ groupId: managingGroup, userId: '' });
            const viaGroups = audience
              .filter(
                (grant) =>
                  grant.groupId &&
                  (['slide', 'playlist', 'data-feed'].includes(kind)
                    ? db
                        .prepare(
                          'SELECT groupId FROM memberships WHERE userId=?',
                        )
                        .all(user.id)
                        .some(
                          (m) =>
                            accounts.related(m.groupId, grant.groupId) ||
                            accounts.related(grant.groupId, m.groupId),
                        )
                    : accounts.member(user, grant.groupId)),
              )
              .map(
                (grant) =>
                  db
                    .prepare('SELECT name FROM groups WHERE id=?')
                    .get(grant.groupId)?.name,
              )
              .filter(Boolean);
            return {
              kind,
              id: item.id,
              name: item.name,
              direct,
              directPermission:
                audience.find((grant) => grant.userId === user.id)
                  ?.permission || null,
              owner,
              viaGroups,
              effective: accounts.can(user, kind, item.id),
              permission: accounts.permission(user, kind, item.id),
              readOnly:
                accounts.permission(user, kind, item.id) === 'view' ||
                (kind === 'asset' &&
                  !accounts.can(user, kind, item.id) &&
                  !!accounts.canViewAsset(user, item.id)),
            };
          }),
      ),
    );
  });
  app.get('/api/access/:kind/:id', admin, (req, res) => {
    const { kind, id } = req.params;
    if (
      ![
        'slide',
        'asset',
        'playlist',
        'folder',
        'device',
        'slide-folder',
        'playlist-folder',
        'data-feed',
      ].includes(kind)
    )
      throw fail(400, 'Invalid resource');
    requireRecord(kind, id);
    if (
      ['folder', 'slide-folder', 'playlist-folder'].includes(kind) &&
      req.user.role !== 'admin'
    )
      throw fail(403, 'Admin access required');
    res.json({
      canShare: !!canShare(req.user, kind, id),
      grants: grants(kind, id),
      managingGroupId:
        db
          .prepare(
            'SELECT groupId FROM resource_management WHERE kind=? AND id=?',
          )
          .get(kind, id)?.groupId || null,
    });
  });
  function validateAccessTarget(user, kind, id, target) {
    if (!!target.userId === !!target.groupId)
      throw fail(400, 'Choose one user or group');
    requireRecord(kind, id);
    if (!canShare(user, kind, id)) throw fail(403, 'Owner or admin required');
    if (
      target.userId &&
      (user.role !== 'admin' ||
        !db
          .prepare('SELECT id FROM users WHERE id=? AND (disabled=0 OR ?=1)')
          .get(target.userId, Number(target.remove)))
    )
      throw fail(403, 'Admin assigns users');
    if (
      target.groupId &&
      (!db.prepare('SELECT id FROM groups WHERE id=?').get(target.groupId) ||
        (!target.remove &&
          user.role !== 'admin' &&
          !accounts.member(user, target.groupId) &&
          !(
            kind === 'slide' &&
            db
              .prepare('SELECT groupId FROM memberships WHERE userId=?')
              .all(user.id)
              .some((membership) =>
                accounts.related(target.groupId, membership.groupId),
              )
          )))
    )
      throw fail(
        403,
        'Share with your groups or their descendants; slides may also be shared with parent groups',
      );
  }
  app.post('/api/access/bulk', admin, (req, res) => {
    const input = z
      .object({
        slideIds: z
          .array(z.uuid())
          .min(1)
          .max(100)
          .transform((ids) => [...new Set(ids)]),
        userId: z.string().default(''),
        groupId: z.string().default(''),
        permission: z.enum(['view', 'edit']).default('view'),
      })
      .strict()
      .parse(req.body);
    const target = {
      userId: input.userId,
      groupId: input.groupId,
      permission: input.permission,
      remove: false,
    };
    siteTransaction(db, () => {
      for (const id of input.slideIds)
        validateAccessTarget(req.user, 'slide', id, target);
      for (const id of input.slideIds) grantTree(req.user, 'slide', id, target);
    });
    res.json({ updated: input.slideIds.length });
  });
  app.post('/api/access/:kind/:id', admin, (req, res) => {
    const { kind, id } = req.params;
    if (
      ![
        'slide',
        'asset',
        'playlist',
        'folder',
        'device',
        'slide-folder',
        'playlist-folder',
        'data-feed',
      ].includes(kind)
    )
      throw fail(400, 'Invalid resource');
    const target = z
      .object({
        userId: z.string().default(''),
        groupId: z.string().default(''),
        remove: z.boolean().default(false),
        permission: z.enum(['view', 'edit']).default('view'),
      })
      .parse(req.body);
    validateAccessTarget(req.user, kind, id, target);
    db.exec('BEGIN IMMEDIATE');
    try {
      if (target.remove) {
        db.prepare(
          'DELETE FROM resource_grants WHERE kind=? AND id=? AND userId=? AND groupId=?',
        ).run(kind, id, target.userId, target.groupId);
        db.prepare(
          'DELETE FROM resource_permissions WHERE kind=? AND id=? AND userId=? AND groupId=?',
        ).run(kind, id, target.userId, target.groupId);
      } else grantTree(req.user, kind, id, target);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    res.json({ ok: true });
  });
  app.put('/api/access/:kind/:id/management', admin, (req, res) => {
    const { kind, id } = req.params;
    if (
      ![
        'slide',
        'playlist',
        'slide-folder',
        'playlist-folder',
        'data-feed',
      ].includes(kind)
    )
      throw fail(400, 'Invalid resource');
    const item = requireEditable(kind, id);
    const { groupId } = z
      .object({ groupId: z.uuid().nullable() })
      .parse(req.body);
    put(kind, { ...item, managingGroupId: groupId });
    res.json({ ok: true });
  });
  const organization = mountLibraryOrganization(app, {
    db,
    admin,
    administrator,
    allRecords,
    put,
    remove,
    requireEditable,
  });
  const publicResource = (kind, item) => ({
    ...item,
    ...(kind === 'playlist' ? publicationMetadata(resolvedPlaylist(item)) : {}),
    folderId: item.folderId || null,
    tags: item.tags || [],
    readOnly: !accounts.canEdit(
      accounts.context.getStore()?.user,
      kind,
      item.id,
    ),
    managingGroupId:
      db
        .prepare(
          'SELECT groupId FROM resource_management WHERE kind=? AND id=?',
        )
        .get(kind, item.id)?.groupId || null,
  });
  const dataFeeds = mountDataFeeds(app, {
    db,
    accounts,
    admin,
    administrator,
    allRecords,
    list,
    put,
    remove,
    requireRecord,
    requireEditable,
    publicResource,
  });
  function resolvedPlaylist(p) {
    if (!p.fork) return p;
    try {
      const result = {
        ...p,
        items: composeFork(
          p,
          allRecords('playlist').find(
            (master) => master.id === p.fork.masterId,
          ),
        ),
      };
      return result;
    } catch (error) {
      return { ...p, forkSyncError: error.message };
    }
  }
  const publicationMetadata = (p) => ({
    publicationState: publicationState(p),
    publishedAt: p.published?.publishedAt || null,
    publishedRevision: p.published?.revision || null,
    publishedSlideIds:
      p.published?.items
        ?.map((item) => item.slide?.id ?? item.slideId)
        .filter(Boolean) || [],
  });
  app.get('/api/library', admin, (req, res) => {
    const sites = db
      .prepare('SELECT * FROM sites ORDER BY siteNumber,id')
      .all();
    const canApproveSite = (site) =>
      !site.archivedAt &&
      (req.user.role === 'admin' || siteMember(db, req.user, site));
    const devices = db
      .prepare(
        "SELECT body FROM records WHERE kind='device' ORDER BY rowid DESC",
      )
      .all()
      .map((row) => JSON.parse(row.body))
      .filter(
        (device) =>
          accounts.can(req.user, 'device', device.id) ||
          (!device.approved &&
            sites.some(
              (site) =>
                site.siteNumber === device.requestedSiteNumber &&
                canApproveSite(site),
            )),
      );
    const groups = db
      .prepare(
        'SELECT id,name,parentId FROM groups ORDER BY name COLLATE NOCASE',
      )
      .all()
      .filter(
        (group) =>
          req.user.role === 'admin' ||
          db
            .prepare('SELECT groupId FROM memberships WHERE userId=?')
            .all(req.user.id)
            .some(
              (m) =>
                accounts.related(m.groupId, group.id) ||
                accounts.related(group.id, m.groupId),
            ),
      );
    for (const group of groups)
      group.directMember = !!db
        .prepare('SELECT 1 FROM memberships WHERE groupId=? AND userId=?')
        .get(group.id, req.user.id);
    const visibleGroups = new Set(groups.map((group) => group.id));
    const withGroups = (kind, item) => {
      const audience = grants(kind, item.id);
      const sharedGroups = audience.filter((grant) => grant.groupId);
      const manager = db
        .prepare(
          'SELECT groupId FROM resource_management WHERE kind=? AND id=?',
        )
        .get(kind, item.id)?.groupId;
      if (manager && !sharedGroups.some((g) => g.groupId === manager))
        sharedGroups.push({ groupId: manager, userId: '', permission: 'edit' });
      return {
        ...item,
        ...(kind === 'slide'
          ? { isPublic: accounts.isPublic(kind, item.id) }
          : {}),
        canShare: !!canShare(req.user, kind, item.id),
        readOnly: !accounts.canEdit(req.user, kind, item.id),
        managingGroupId:
          db
            .prepare(
              'SELECT groupId FROM resource_management WHERE kind=? AND id=?',
            )
            .get(kind, item.id)?.groupId || null,
        groupIds: sharedGroups
          .map((grant) => grant.groupId)
          .filter((id) => visibleGroups.has(id)),
        accessTags: [
          ...sharedGroups
            .filter((grant) => visibleGroups.has(grant.groupId))
            .map((grant) => ({
              type: 'group',
              id: grant.groupId,
              name: groups.find((group) => group.id === grant.groupId).name,
            })),
          ...audience
            .filter((grant) => grant.userId)
            .flatMap((grant) => {
              const person = db
                .prepare(
                  'SELECT id,name,username,role,disabled FROM users WHERE id=?',
                )
                .get(grant.userId);
              if (
                !person ||
                person.disabled ||
                person.role === 'admin' ||
                sharedGroups.some((group) =>
                  accounts.member(person, group.groupId),
                )
              )
                return [];
              return [
                {
                  type: 'user',
                  id: person.id,
                  name: person.name,
                  username: person.username,
                },
              ];
            }),
        ],
      };
    };
    res.json({
      groups,
      sites: sites
        .filter(
          (site) =>
            req.user.role === 'admin' ||
            canApproveSite(site) ||
            list('device').some((device) => device.siteId === site.id) ||
            list('data-feed').some((feed) => feed.siteId === site.id),
        )
        .map(({ id, siteNumber, name, archivedAt, ...site }) => ({
          id,
          siteNumber,
          name,
          archivedAt,
          accessGroupId: site.accessGroupId || null,
          canApprove: canApproveSite({ ...site, archivedAt }),
        })),
      dataFeeds: list('data-feed').map((feed) =>
        withGroups(
          'data-feed',
          publicResource('data-feed', {
            ...feedMetadata(feed),
            applicationName: feed.applicationId
              ? db
                  .prepare('SELECT name FROM data_feed_applications WHERE id=?')
                  .get(feed.applicationId)?.name || null
              : null,
            siteNumber: feed.siteId
              ? db
                  .prepare('SELECT siteNumber FROM sites WHERE id=?')
                  .get(feed.siteId)?.siteNumber || null
              : null,
          }),
        ),
      ),
      slides: list('slide').map((item) =>
        withGroups('slide', publicResource('slide', item)),
      ),
      slideFolders: organization.visibleFolders('slide', req.user),
      playlistFolders: organization.visibleFolders('playlist', req.user),
      playlists: list('playlist')
        .map(resolvedPlaylist)
        .map(
          ({
            published,
            publishedEntries: _entries,
            publishedForkState: _forkState,
            ...p
          }) => ({
            ...withGroups('playlist', publicResource('playlist', p)),
            ...publicationMetadata({ ...p, published }),
          }),
        ),
      assets: allRecords('asset')
        // Imported (hidden) pictures are still sent to whoever can see their
        // slide so it renders; the Media page itself never lists them.
        .filter((asset) => accounts.canViewAsset(req.user, asset.id))
        .map((asset) => ({
          ...withGroups('asset', publicAsset(asset)),
          readOnly: !accounts.can(req.user, 'asset', asset.id),
        })),
      folders: allRecords('folder').map((item) => ({
        id: item.id,
        name: item.name,
        parentId: item.parentId || null,
        readOnly: req.user.role !== 'admin',
      })),
      devices: devices.map((item) => ({
        ...withGroups('device', publicDevice(item)),
        canApprove:
          !item.approved &&
          (req.user.role === 'admin' ||
            sites.some(
              (site) =>
                site.siteNumber === item.requestedSiteNumber &&
                canApproveSite(site),
            )),
      })),
    });
  });
  function checkImages(slide, user) {
    for (const layer of slide.layers) {
      if (!['image', 'video'].includes(layer.type)) continue;
      if (layer.removedMedia) continue;
      const asset = allRecords('asset').find(
        (item) => item.id === layer.assetId,
      );
      if (!asset || !accounts.canViewAsset(user, asset.id))
        throw fail(404, 'Referenced item not found');
      if ((asset.kind === 'video') !== (layer.type === 'video'))
        throw fail(400, 'The media type must match its image or video layer');
    }
  }
  function checkFonts(slide) {
    for (const layer of slide.layers) {
      if (
        layer.fontId &&
        !db.prepare('SELECT 1 FROM custom_fonts WHERE id=?').get(layer.fontId)
      )
        throw fail(400, 'A selected custom font is no longer available');
    }
  }
  function createSlideRecord(user, body) {
    const slide = trackStarterText(slideSchema.parse(body));
    organization.validateFolder('slide', slide.folderId, user);
    dataFeeds.validateLayers(slide, user);
    checkImages(slide, user);
    checkFonts(slide);
    return publicResource(
      'slide',
      put('slide', {
        ...slide,
        id: randomUUID(),
        updatedAt: new Date().toISOString(),
      }),
    );
  }
  app.post('/api/slides', admin, (req, res) => {
    res.status(201).json(createSlideRecord(req.user, req.body));
  });
  const pptxUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 60 * 1024 * 1024,
      files: 1,
      fields: 4,
      fieldSize: 1024,
      parts: 6,
    },
  });
  async function preparePptxImage(bytes, { crop, flipH, flipV }) {
    let image = sharp(bytes, { density: 300, limitInputPixels: 100_000_000 });
    const { width, height } = await image.metadata();
    const left = Math.min(width - 1, Math.round(crop.l * width));
    const top = Math.min(height - 1, Math.round(crop.t * height));
    const cropped = {
      left,
      top,
      width: Math.max(1, width - left - Math.round(crop.r * width)),
      height: Math.max(1, height - top - Math.round(crop.b * height)),
    };
    if (cropped.width !== width || cropped.height !== height)
      image = sharp(await image.extract(cropped).png().toBuffer());
    if (flipH) image = sharp(await image.flop().png().toBuffer());
    if (flipV) image = sharp(await image.flip().png().toBuffer());
    return image.png().toBuffer();
  }
  app.post(
    '/api/slides/import-pptx',
    admin,
    pptxUpload.single('file'),
    async (req, res) => {
      if (!req.file) throw fail(400, 'Choose a PowerPoint (.pptx) file');
      const folderId = req.body.folderId || null;
      const managingGroupId = req.body.managingGroupId || null;
      organization.validateFolder('slide', folderId, req.user);
      const deckName =
        path
          .basename(req.file.originalname || 'Imported slides')
          .replace(/\.pptx$/i, '')
          .trim()
          .slice(0, 60) || 'Imported slides';
      const converted = convertPptx(req.file.buffer, {
        deckName,
        customFonts: db.prepare('SELECT id,family FROM custom_fonts').all(),
      });
      const warnings = [...converted.warnings];
      const created = [];
      const made = [];
      const cache = new Map();
      let imageCount = 0;
      try {
        for (const [index, slide] of converted.slides.entries()) {
          const layers = [];
          for (const layer of slide.layers) {
            if (!layer.image) {
              layers.push(layer);
              continue;
            }
            const { part, crop, flipH, flipV } = layer.image;
            const key = [
              index,
              part,
              ...[crop.l, crop.t, crop.r, crop.b].map((n) => n.toFixed(4)),
              !!flipH,
              !!flipV,
            ].join('|');
            let assetId = cache.get(key);
            if (!assetId) {
              if (imageCount >= 150) {
                warnings.push(
                  `Slide ${index + 1}: images beyond the first 150 were skipped.`,
                );
                continue;
              }
              imageCount++;
              try {
                const stored = await storeImageAsset(
                  await preparePptxImage(layer.image.bytes, {
                    crop,
                    flipH,
                    flipV,
                  }),
                  `${deckName} – ${path.posix.basename(part)}`,
                  null,
                  [],
                  { hidden: true, source: 'pptx' },
                );
                created.push(stored);
                assetId = stored.id;
                cache.set(key, assetId);
              } catch {
                warnings.push(
                  `Slide ${index + 1}: an unsupported or damaged image (${path.posix.basename(part)}) was skipped.`,
                );
                continue;
              }
            }
            const { image: _image, ...rest } = layer;
            layers.push({ ...rest, assetId });
          }
          slide.layers = layers;
        }
        for (const slide of converted.slides) {
          const record = createSlideRecord(req.user, {
            ...slide,
            folderId,
            ...(managingGroupId ? { managingGroupId } : {}),
          });
          made.push(record);
          // Each imported picture belongs to exactly one slide.
          for (const layer of record.layers) {
            const asset = created.find((a) => a.id === layer.assetId);
            if (asset && !asset.slideId) {
              asset.slideId = record.id;
              put('asset', asset);
            }
          }
        }
        res.status(201).json({ slides: made, warnings });
      } catch (error) {
        // Nothing is kept if any slide fails: remove what was stored so far.
        for (const slide of made) remove('slide', slide.id);
        for (const asset of created) {
          try {
            remove('asset', asset.id);
            for (const name of assetFiles(asset))
              unlinkSync(path.join(root, 'media', name));
          } catch {
            /* Best effort cleanup. */
          }
        }
        throw error;
      }
    },
  );
  app.put('/api/slides/:id/public', admin, (req, res) => {
    const input = z.object({ public: z.boolean() }).strict().parse(req.body);
    requireRecord('slide', req.params.id);
    if (!canShare(req.user, 'slide', req.params.id))
      throw fail(403, 'Only the slide owner or an admin can make it public');
    accounts.setPublic('slide', req.params.id, input.public);
    res.json({ isPublic: input.public });
  });
  app.put('/api/slides/:id', admin, (req, res) => {
    const previous = requireEditable('slide', req.params.id);
    const slide = trackStarterText(
      slideSchema.parse({
        ...req.body,
        folderId:
          req.body.folderId === undefined
            ? previous.folderId || null
            : req.body.folderId,
        tags: req.body.tags === undefined ? previous.tags || [] : req.body.tags,
        managingGroupId:
          req.body.managingGroupId === undefined
            ? previous.managingGroupId
            : req.body.managingGroupId,
      }),
      previous,
    );
    organization.validateFolder('slide', slide.folderId, req.user);
    dataFeeds.validateLayers(slide, req.user);
    checkImages(slide, req.user);
    checkFonts(slide);
    const saved = put('slide', {
      ...slide,
      id: req.params.id,
      updatedAt: new Date().toISOString(),
    });
    refreshPublishedSlide(saved);
    res.json(publicResource('slide', saved));
  });
  app.delete('/api/slides/:id', admin, (req, res) => {
    requireEditable('slide', req.params.id);
    if (
      allRecords('playlist').some(
        (p) =>
          p.items.some((i) => i.slideId === req.params.id) ||
          p.published?.items.some((i) => i.slide?.id === req.params.id),
      )
    )
      throw fail(
        409,
        'Remove this slide from playlist drafts and publish their updated versions first',
      );
    // Pictures created by a PowerPoint import live and die with their slide.
    // A duplicated slide shares them, so they pass to a remaining user instead.
    const owned = allRecords('asset').filter(
      (a) => a.slideId === req.params.id,
    );
    const users = (assetId) => {
      const uses = (slide) =>
        slide?.id !== req.params.id &&
        slide?.layers?.some((layer) => layer.assetId === assetId);
      return (
        allRecords('slide').find(uses) ||
        allRecords('playlist')
          .flatMap((p) => p.published?.items || [])
          .map((item) => item.slide)
          .find(uses)
      );
    };
    const orphaned = [];
    db.exec('SAVEPOINT slide_delete');
    try {
      remove('slide', req.params.id);
      for (const asset of owned) {
        const heir = users(asset.id);
        if (heir) {
          put('asset', { ...asset, slideId: heir.id });
          continue;
        }
        remove('asset', asset.id);
        for (const table of ['resource_access', 'resource_grants'])
          db.prepare(`DELETE FROM ${table} WHERE kind=? AND id=?`).run(
            'asset',
            asset.id,
          );
        orphaned.push(asset);
      }
      db.exec('RELEASE slide_delete');
    } catch (error) {
      db.exec('ROLLBACK TO slide_delete; RELEASE slide_delete');
      throw error;
    }
    for (const name of orphaned.flatMap(assetFiles))
      try {
        unlinkSync(path.join(root, 'media', name));
      } catch (error) {
        if (error.code !== 'ENOENT')
          console.error('Imported image file could not be removed', error);
      }
    res.json({ ok: true });
  });
  function validatePlaylist(body, previous = null, allowFork = false) {
    const p = playlistSchema.parse({
      ...body,
      ...(previous && body.folderId === undefined
        ? { folderId: previous.folderId || null }
        : {}),
      ...(previous && body.tags === undefined
        ? { tags: previous.tags || [] }
        : {}),
    });
    organization.validateFolder(
      'playlist',
      p.folderId,
      accounts.context.getStore()?.user,
    );
    if (
      (p.fork && !previous?.fork && !allowFork) ||
      (previous?.fork &&
        (!p.fork || p.fork.masterId !== previous.fork.masterId))
    )
      throw fail(
        400,
        'Use Fork playlist to create a linked fork; its master cannot be changed',
      );
    try {
      p.items = identifyEntries(p.items, previous?.items || []);
    } catch (error) {
      throw fail(400, error.message);
    }
    if (p.fork) {
      const master = requireRecord('playlist', p.fork.masterId);
      const sources = new Set((master.publishedEntries || []).map((i) => i.id));
      for (const item of p.items)
        if (!item.sourceEntryId && sources.has(item.id))
          throw fail(400, 'Local entry IDs cannot replace inherited entries');
      for (const item of p.items)
        if (
          item.sourceEntryId &&
          (item.id !== item.sourceEntryId || !sources.has(item.sourceEntryId))
        )
          throw fail(
            400,
            'An inherited entry is no longer in the master; reload this playlist',
          );
      let anchor = null;
      p.items = p.items.map((item) => {
        if (item.sourceEntryId) {
          anchor = item.sourceEntryId;
          return item;
        }
        return { ...item, afterEntryId: anchor };
      });
      try {
        p.items = composeFork(p, master);
      } catch (error) {
        throw fail(400, error.message);
      }
    } else if (p.items.some((i) => i.sourceEntryId || i.skipped))
      throw fail(400, 'Only forks can contain inherited or skipped entries');
    p.items.forEach((i) => requireRecord('slide', i.slideId));
    return p;
  }
  function playlistShareChanges(user, playlistId, candidate) {
    const manager =
      candidate.managingGroupId !== undefined
        ? candidate.managingGroupId
        : playlistId
          ? db
              .prepare(
                'SELECT groupId FROM resource_management WHERE kind=? AND id=?',
              )
              .get('playlist', playlistId)?.groupId
          : null;
    const targets = [];
    const playlistOwner = playlistId
      ? db
          .prepare('SELECT ownerId FROM resource_access WHERE kind=? AND id=?')
          .get('playlist', playlistId)?.ownerId
      : user.id;
    if (playlistOwner && !manager)
      targets.push({
        userId: playlistOwner,
        groupId: '',
        label:
          db.prepare('SELECT name FROM users WHERE id=?').get(playlistOwner)
            ?.name || 'Playlist owner',
      });
    if (playlistId) {
      for (const grant of grants('playlist', playlistId)) {
        targets.push({
          ...grant,
          label: grant.userId
            ? db.prepare('SELECT name FROM users WHERE id=?').get(grant.userId)
                ?.name || 'Shared user'
            : db
                .prepare('SELECT name FROM groups WHERE id=?')
                .get(grant.groupId)?.name || 'Shared group',
        });
      }
    }
    const resources = new Map();
    if (candidate.fork) {
      const master = requireRecord('playlist', candidate.fork.masterId);
      resources.set(`playlist:${master.id}`, {
        kind: 'playlist',
        id: master.id,
        name: master.name,
      });
    }
    if (manager && !targets.some((t) => t.groupId === manager))
      targets.push({
        userId: '',
        groupId: manager,
        label:
          db.prepare('SELECT name FROM groups WHERE id=?').get(manager)?.name ||
          'Managing group',
      });
    for (const { slideId } of candidate.items) {
      const slide = requireRecord('slide', slideId);
      resources.set(`slide:${slide.id}`, {
        kind: 'slide',
        id: slide.id,
        name: slide.name,
      });
      for (const layer of slide.layers) {
        if (!['image', 'video'].includes(layer.type) || !layer.assetId)
          continue;
        if (layer.removedMedia) continue;
        const asset = allRecords('asset').find(
          (item) => item.id === layer.assetId,
        );
        if (!asset || !accounts.canViewAsset(user, asset.id))
          throw fail(404, 'Referenced media not found');
        // Slide visibility supplies read-only media access; do not request media editing grants.
      }
    }
    const changes = [];
    for (const resource of resources.values()) {
      for (const target of targets) {
        const accessible = target.userId
          ? accounts.can(
              db.prepare('SELECT * FROM users WHERE id=?').get(target.userId),
              resource.kind,
              resource.id,
            )
          : accounts.groupCan(target.groupId, resource.kind, resource.id);
        if (accessible) continue;
        const canShare = !!canShareResource(user, resource.kind, resource.id);
        changes.push({
          ...resource,
          target: { userId: target.userId, groupId: target.groupId },
          targetLabel: target.label,
          canShare,
        });
      }
    }
    return changes;
  }
  function canShareResource(user, kind, id) {
    return canShare(user, kind, id);
  }
  app.post('/api/playlists/:id/share-plan', admin, (req, res) => {
    const playlistId = req.params.id === 'new' ? '' : req.params.id;
    if (playlistId) requireEditable('playlist', playlistId);
    const candidate = validatePlaylist(
      req.body,
      req.params.id && req.params.id !== 'new'
        ? get('playlist', req.params.id)
        : null,
    );
    res.json(playlistShareChanges(req.user, playlistId, candidate));
  });
  app.post('/api/playlists/:id/share-apply', admin, (req, res) => {
    if (req.params.id !== 'new') requireEditable('playlist', req.params.id);
    const changes = z
      .array(
        z.object({
          kind: z.enum(['slide', 'asset', 'playlist']),
          id: z.string(),
          target: z.object({ userId: z.string(), groupId: z.string() }),
        }),
      )
      .parse(req.body);
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const change of changes) {
        if (!!change.target.userId === !!change.target.groupId)
          throw fail(400, 'Choose one sharing recipient');
        requireRecord(change.kind, change.id);
        if (!canShareResource(req.user, change.kind, change.id))
          throw fail(403, 'You cannot share one or more referenced items');
        if (
          change.target.userId &&
          (req.user.role !== 'admin' ||
            !db
              .prepare('SELECT id FROM users WHERE id=? AND disabled=0')
              .get(change.target.userId))
        )
          throw fail(403, 'Only an admin can share with individual users');
        if (
          change.target.groupId &&
          (!db
            .prepare('SELECT id FROM groups WHERE id=?')
            .get(change.target.groupId) ||
            (req.user.role !== 'admin' &&
              !accounts.member(req.user, change.target.groupId)))
        )
          throw fail(403, 'Join the recipient group before sharing');
        db.prepare(
          'INSERT OR IGNORE INTO resource_grants VALUES (?,?,?,?)',
        ).run(
          change.kind,
          change.id,
          change.target.userId,
          change.target.groupId,
        );
        db.prepare(
          'INSERT OR REPLACE INTO resource_permissions VALUES (?,?,?,?,?)',
        ).run(
          change.kind,
          change.id,
          change.target.userId,
          change.target.groupId,
          change.kind === 'asset' ? 'edit' : 'view',
        );
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    res.json({ ok: true });
  });
  app.post('/api/playlists', admin, (req, res) =>
    res.status(201).json(
      publicResource(
        'playlist',
        put('playlist', {
          ...validatePlaylist(
            req.body,
            req.params.id && req.params.id !== 'new'
              ? get('playlist', req.params.id)
              : null,
          ),
          id: randomUUID(),
          updatedAt: new Date().toISOString(),
        }),
      ),
    ),
  );
  app.put('/api/playlists/:id', admin, (req, res) => {
    const p = requireEditable('playlist', req.params.id);
    res.json(
      publicResource(
        'playlist',
        put('playlist', {
          ...p,
          ...validatePlaylist(
            req.body,
            req.params.id && req.params.id !== 'new'
              ? get('playlist', req.params.id)
              : null,
          ),
          updatedAt: new Date().toISOString(),
        }),
      ),
    );
  });
  app.delete('/api/playlists/:id', admin, (req, res) => {
    requireEditable('playlist', req.params.id);
    if (allRecords('playlist').some((p) => p.fork?.masterId === req.params.id))
      throw fail(
        409,
        'This playlist has linked forks; delete those forks first',
      );
    if (allRecords('device').some((d) => d.playlistId === req.params.id))
      throw fail(409, 'Unassign this playlist from devices first');
    remove('playlist', req.params.id);
    res.json({ ok: true });
  });
  app.post('/api/playlists/:id/fork', admin, (req, res) => {
    const master = requireRecord('playlist', req.params.id);
    if (!master.published)
      throw fail(400, 'Publish the master before creating a fork');
    let ancestor = master;
    let depth = 0;
    while (ancestor?.fork) {
      if (++depth >= 8)
        throw fail(400, 'Fork nesting is limited to eight levels');
      ancestor = allRecords('playlist').find(
        (p) => p.id === ancestor.fork.masterId,
      );
    }
    const input = z
      .object({
        name: z.string().trim().min(1).max(100),
        managingGroupId: z.uuid().nullable().optional(),
      })
      .parse(req.body);
    const candidate = validatePlaylist(
      {
        ...input,
        items: [],
        fork: { masterId: master.id, order: 'master', speed: 1 },
      },
      null,
      true,
    );
    const fork = put('playlist', {
      ...candidate,
      id: randomUUID(),
      updatedAt: new Date().toISOString(),
    });
    res.status(201).json(publicResource('playlist', fork));
  });
  function checkPublicationRecipients(
    playlist,
    items = playlist.items.filter((item) => !item.skipped),
  ) {
    const recipients = grants('playlist', playlist.id);
    const management = db
      .prepare('SELECT groupId FROM resource_management WHERE kind=? AND id=?')
      .get('playlist', playlist.id)?.groupId;
    if (management) recipients.push({ userId: '', groupId: management });
    else {
      const owner = db
        .prepare('SELECT ownerId FROM resource_access WHERE kind=? AND id=?')
        .get('playlist', playlist.id)?.ownerId;
      if (owner) recipients.push({ userId: owner, groupId: '' });
    }
    for (const audience of recipients) {
      const visible = (kind, id) =>
        audience.userId
          ? accounts.can(
              db.prepare('SELECT * FROM users WHERE id=?').get(audience.userId),
              kind,
              id,
            )
          : accounts.groupCan(audience.groupId, kind, id);
      if (playlist.fork && !visible('playlist', playlist.fork.masterId))
        throw new Error(
          'Viewing access to the master is required for every fork recipient',
        );
      for (const item of items) {
        if (!visible('slide', item.slideId || item.slide.id))
          throw fail(
            409,
            'Viewing access to every slide is required for every playlist recipient',
          );
        const slide =
          item.slide || allRecords('slide').find((s) => s.id === item.slideId);
        for (const layer of slide?.layers || [])
          // A relative source is authorized against each screen's resolved local
          // feed at delivery, not against the editor's example store here.
          if (
            layer.data &&
            layer.data.feedId &&
            !layer.data.siteBinding &&
            !visible('data-feed', layer.data.feedId)
          )
            throw fail(
              409,
              'Viewing access to every data feed is required for every playlist recipient',
            );
      }
    }
  }
  function propagateForks(masterId, visited = new Set()) {
    if (visited.has(masterId)) return;
    visited.add(masterId);
    for (const fork of allRecords('playlist').filter(
      (p) => p.fork?.masterId === masterId && p.publishedForkState,
    )) {
      try {
        const candidate = resolvedPlaylist({
          ...fork,
          ...fork.publishedForkState,
        });
        delete candidate.forkSyncError;
        candidate.items = composeFork(
          candidate,
          allRecords('playlist').find((p) => p.id === masterId),
        );
        checkPublicationRecipients(candidate);
        const published = accounts.context.run(undefined, () =>
          snapshot(candidate, true),
        );
        fork.published = published;
        fork.publishedEntries = candidate.items
          .filter((item) => !item.skipped)
          .map((i) => ({
            ...i,
            duration: Math.max(
              2,
              Math.min(
                3600,
                Math.round(i.duration / (candidate.fork.speed || 1)),
              ),
            ),
          }));
        delete fork.forkSyncError;
        db.prepare(
          "UPDATE records SET body=? WHERE kind='playlist' AND id=?",
        ).run(JSON.stringify(fork), fork.id);
        propagateForks(fork.id, visited);
      } catch (error) {
        fork.forkSyncError = error.message;
        db.prepare(
          "UPDATE records SET body=? WHERE kind='playlist' AND id=?",
        ).run(JSON.stringify(fork), fork.id);
      }
    }
  }
  function playlistAssets(items) {
    const mediaIds = new Set(
      items.flatMap((item) =>
        item.slide.layers
          .filter(
            (layer) =>
              ['image', 'video'].includes(layer.type) && !layer.removedMedia,
          )
          .map((layer) => layer.assetId),
      ),
    );
    const fontIds = new Set(
      items.flatMap((item) =>
        item.slide.layers.map((layer) => layer.fontId).filter(Boolean),
      ),
    );
    // A 4K copy travels only with 4K slides, so 1080p playlists download nothing new.
    const uhdIds = new Set(
      items
        .filter((item) => item.slide.uhd)
        .flatMap((item) => item.slide.layers.map((layer) => layer.assetId)),
    );
    const assets = [...mediaIds].flatMap((id) => {
      let asset = allRecords('asset').find((item) => item.id === id);
      if (!asset) throw fail(404, 'Referenced media not found');
      if (asset.uhd && !uhdIds.has(id)) {
        const { uhd: _uhd, ...standard } = asset;
        asset = standard;
      }
      return asset.kind === 'video'
        ? [asset, { id: `${asset.id}-poster`, kind: 'image', ...asset.poster }]
        : [asset];
    });
    for (const id of fontIds) {
      const font = db
        .prepare(
          'SELECT id,family,filename,format,bytes,sha256 FROM custom_fonts WHERE id=?',
        )
        .get(id);
      if (!font) throw fail(404, 'Referenced font not found');
      assets.push({
        ...font,
        name: font.family,
        kind: 'font',
        url: `/media/${String(font.filename)}`,
      });
    }
    return assets;
  }
  function manifestSlide(slide) {
    const {
      folderId: _folderId,
      tags: _tags,
      managingGroupId: _management,
      ...content
    } = slide;
    return {
      ...content,
      layers: content.layers.map(
        ({ starterText: _starterText, ...layer }) => layer,
      ),
    };
  }
  function snapshot(p, publishing = false, previewing = false) {
    if (p.fork) {
      requireRecord('playlist', p.fork.masterId);
      try {
        p = {
          ...p,
          items: composeFork(
            p,
            allRecords('playlist').find((m) => m.id === p.fork.masterId),
          ),
        };
      } catch (error) {
        throw fail(409, error.message);
      }
      p.items.forEach((i) => requireRecord('slide', i.slideId));
    }
    const master = p.fork
      ? allRecords('playlist').find((m) => m.id === p.fork.masterId)
      : null;
    const contentSlide = (slide) =>
      manifestSlide(publishing ? removeUntouchedStarter(slide) : slide);
    const items = p.items
      .filter((item) => !item.skipped)
      .map((item) => ({
        duration: Math.max(
          2,
          Math.min(3600, Math.round(item.duration / (p.fork?.speed || 1))),
        ),
        startsAt:
          item.scheduleEnabled === false ? null : (item.startsAt ?? null),
        scheduleEnabled: item.scheduleEnabled,
        expiresAt:
          item.scheduleEnabled === false ? null : (item.expiresAt ?? null),
        slide: contentSlide(
          item.sourceEntryId
            ? master.published.items[
                master.publishedEntries.findIndex(
                  (e) => e.id === item.sourceEntryId,
                )
              ].slide
            : requireRecord('slide', item.slideId),
        ),
      }));
    if (feedIds({ items }).length > 20)
      throw fail(400, 'A playlist can use at most 20 distinct data feeds');
    if (!previewing)
      for (const item of items)
        dataFeeds.validateLayers(
          item.slide,
          accounts.context.getStore()?.user,
          { publishing },
        );
    return {
      schemaVersion: items.some((i) =>
        i.slide.layers.some((l) => l.type === 'video'),
      )
        ? 5
        : items.some((i) => i.slide.layers.some((l) => !!l.data))
          ? 4
          : items.some((item) =>
                item.slide.layers.some(
                  (layer) =>
                    ['shape', 'stocks'].includes(layer.type) ||
                    (layer.type === 'weather' &&
                      ['vertical', 'forecast-card'].includes(
                        layer.weather?.layout,
                      )),
                ),
              )
            ? 3
            : 2,
      revision: randomUUID(),
      name: p.name,
      publishedAt: new Date().toISOString(),
      transition: p.transition || { type: 'cut', durationMs: 500 },
      items,
      assets: playlistAssets(items),
    };
  }
  function refreshPublishedSlide(slide) {
    slide = removeUntouchedStarter(slide);
    const rows = db
      .prepare("SELECT id,body FROM records WHERE kind='playlist'")
      .all();
    for (const row of rows) {
      const playlist = JSON.parse(row.body);
      const published = playlist.published;
      if (!published?.items?.some((item) => item.slide?.id === slide.id))
        continue;
      try {
        const nextItems = published.items.map((item) =>
          item.slide?.id === slide.id ? { ...item, slide } : item,
        );
        if (feedIds({ items: nextItems }).length > 20)
          throw fail(409, 'A playlist can use at most 20 distinct data feeds');
        checkPublicationRecipients(
          playlist,
          published.items.map((item) =>
            item.slide?.id === slide.id ? { ...item, slide } : item,
          ),
        );
      } catch (error) {
        if (playlist.fork) {
          playlist.forkSyncError = error.message;
          db.prepare(
            "UPDATE records SET body=? WHERE kind='playlist' AND id=?",
          ).run(JSON.stringify(playlist), playlist.id);
        }
        continue;
      }
      const items = published.items.map((item) =>
        item.slide?.id === slide.id
          ? { ...item, slide: manifestSlide(slide) }
          : item,
      );
      playlist.published = {
        ...published,
        schemaVersion: items.some((i) =>
          i.slide.layers.some((l) => l.type === 'video'),
        )
          ? 5
          : items.some((i) => i.slide.layers.some((l) => !!l.data))
            ? 4
            : published.schemaVersion,
        revision: randomUUID(),
        publishedAt: new Date().toISOString(),
        items,
        assets: playlistAssets(items),
      };
      db.prepare(
        "UPDATE records SET body=? WHERE kind='playlist' AND id=?",
      ).run(JSON.stringify(playlist), playlist.id);
    }
  }
  app.post('/api/playlists/:id/publish', admin, (req, res) => {
    const p = requireEditable('playlist', req.params.id);
    p.items = resolvedPlaylist(p).items;
    if (!p.items.some((item) => !item.skipped))
      throw fail(400, 'Include at least one slide before publishing');
    p.published = snapshot(p, true);
    checkPublicationRecipients(p, p.published.items);
    delete p.forkSyncError;
    p.publishedEntries = p.items
      .filter((item) => !item.skipped)
      .map((i) => ({
        ...i,
        duration: Math.max(
          2,
          Math.min(3600, Math.round(i.duration / (p.fork?.speed || 1))),
        ),
      }));
    if (p.fork)
      p.publishedForkState = {
        name: p.name,
        transition: structuredClone(
          p.transition || { type: 'cut', durationMs: 500 },
        ),
        fork: structuredClone(p.fork),
        items: structuredClone(p.items),
      };
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const id of new Set(
        p.items
          .filter((item) => !item.sourceEntryId)
          .map((item) => item.slideId),
      )) {
        const slide = requireRecord('slide', id);
        const cleaned = removeUntouchedStarter(slide);
        if (
          cleaned.layers.length !== slide.layers.length &&
          accounts.canEdit(req.user, 'slide', id)
        ) {
          const saved = put('slide', {
            ...cleaned,
            updatedAt: new Date().toISOString(),
          });
          refreshPublishedSlide(saved);
        }
      }
      put('playlist', p);
      propagateForks(p.id);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    res.json(publicationMetadata(p));
  });
  app.get('/api/preview/:id', admin, (req, res) => {
    const playlist = requireRecord('playlist', req.params.id);
    const published = req.query.version === 'published';
    if (published && !playlist.published)
      throw fail(404, 'This playlist has not been published');
    let manifest = published
      ? structuredClone(playlist.published)
      : snapshot(playlist, false, true);
    manifest.revision = hash(
      JSON.stringify([manifest.items, manifest.assets, manifest.transition]),
    );
    const previewSite = req.query.siteId
      ? z.uuid().parse(req.query.siteId)
      : null;
    if (previewSite) requireActiveSite(db, previewSite);
    const previewVisible = (id) =>
      accounts.can(req.user, 'data-feed', id) &&
      (!previewSite ||
        (allRecords('data-feed').find((feed) => feed.id === id)?.siteId ||
          null) === previewSite);
    manifest = dataFeeds.resolveSites(manifest, previewSite, previewVisible);
    res.json({
      ...manifest,
      weather: weather.forManifest(manifest),
      stocks: stocks.forManifest(manifest),
      dataFeeds: dataFeeds.snapshots(manifest, previewVisible),
    });
  });
  app.get('/api/weather/zip', admin, async (req, res) => {
    res.json(await zipLookup.lookup(req.query.zip));
  });
  app.get('/api/weather', admin, (req, res) => {
    const config = z
      .object({
        latitude: z
          .string()
          .trim()
          .min(1)
          .transform(Number)
          .pipe(z.number().min(-90).max(90)),
        longitude: z
          .string()
          .trim()
          .min(1)
          .transform(Number)
          .pipe(z.number().min(-180).max(180)),
      })
      .parse(req.query);
    res.json(weather.read(config));
  });
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 15 * 1024 * 1024,
      files: 1,
      fields: 2,
      fieldSize: 1024,
      parts: 3,
    },
  });
  const videos = mountVideos({
    app,
    admin,
    root,
    context: accounts.context,
    processor: videoProcessor,
    validate(userId, fields) {
      const user = db
        .prepare('SELECT * FROM users WHERE id=? AND disabled=0')
        .get(userId);
      if (!user)
        throw fail(403, 'The uploading account is no longer available');
      // The worker may run after this user's role or memberships have changed.
      const state = accounts.context.getStore();
      if (state) state.user = user;
      if (
        state?.groupId &&
        (!db.prepare('SELECT id FROM groups WHERE id=?').get(state.groupId) ||
          (user.role !== 'admin' && !accounts.member(user, state.groupId)))
      )
        throw fail(403, 'The uploading account no longer has group access');
      const { folderId = null } = assetPatchSchema.parse({
        folderId: fields.folderId || null,
      });
      if (folderId) requireRecord('folder', folderId);
      const slideId = fields.shareWithSlideId || '';
      let slideGrants = [];
      if (slideId) {
        requireRecord('slide', slideId);
        if (!canShare(user, 'slide', slideId))
          throw fail(
            403,
            'Only the slide owner or admin can share its audience',
          );
        slideGrants = grants('slide', slideId);
      }
      return { folderId, slideGrants };
    },
    save(asset, { slideGrants }) {
      db.exec('SAVEPOINT video_asset');
      try {
        const saved = put('asset', asset);
        for (const grant of slideGrants)
          db.prepare(
            'INSERT OR IGNORE INTO resource_grants VALUES (?,?,?,?)',
          ).run('asset', asset.id, grant.userId, grant.groupId);
        db.exec('RELEASE video_asset');
        return saved;
      } catch (error) {
        db.exec('ROLLBACK TO video_asset; RELEASE video_asset');
        throw error;
      }
    },
  });
  const fontUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 10 * 1024 * 1024,
      files: 1,
      fields: 1,
      fieldSize: 1024,
      parts: 2,
    },
  });
  const fontFormats = {
    woff2: { signature: 'wOF2', mime: 'font/woff2' },
    woff: { signature: 'wOFF', mime: 'font/woff' },
    ttf: { signature: '\u0000\u0001\u0000\u0000', mime: 'font/ttf' },
    otf: { signature: 'OTTO', mime: 'font/otf' },
  };
  const fontList = () =>
    db
      .prepare(
        'SELECT id,family,format,bytes FROM custom_fonts ORDER BY family COLLATE NOCASE',
      )
      .all()
      .map((font) => ({ ...font, url: `/api/fonts/${String(font.id)}/file` }));
  app.get('/api/fonts', admin, (_req, res) => res.json(fontList()));
  app.get('/api/fonts/:id/file', admin, (req, res) => {
    const font = db
      .prepare('SELECT filename,format FROM custom_fonts WHERE id=?')
      .get(req.params.id);
    if (!font || !existsSync(path.join(root, 'media', font.filename)))
      throw fail(404, 'Font not found');
    res.type(fontFormats[font.format].mime);
    res.set('Cache-Control', 'private, no-store');
    res.sendFile(path.join(root, 'media', font.filename));
  });
  app.post(
    '/api/fonts',
    accounts.administrator,
    fontUpload.single('file'),
    (req, res) => {
      if (!req.file) throw fail(400, 'Choose a font file');
      const family = z.string().trim().min(1).max(80).parse(req.body.family);
      const format = path.extname(req.file.originalname).slice(1).toLowerCase();
      const definition = fontFormats[format];
      if (
        !definition ||
        req.file.buffer.subarray(0, 4).toString('latin1') !==
          definition.signature
      )
        throw fail(400, 'Use a valid WOFF2, WOFF, TTF, or OTF font file');
      if (
        db
          .prepare('SELECT 1 FROM custom_fonts WHERE family=? COLLATE NOCASE')
          .get(family)
      )
        throw fail(409, 'A font with that name already exists');
      const id = randomUUID();
      const filename = `${id}.${format}`;
      const font = {
        id,
        family,
        filename,
        format,
        bytes: req.file.size,
        sha256: hash(req.file.buffer),
      };
      writeFileSync(path.join(root, 'media', filename), req.file.buffer, {
        flag: 'wx',
      });
      try {
        db.prepare('INSERT INTO custom_fonts VALUES (?,?,?,?,?,?)').run(
          id,
          family,
          filename,
          format,
          req.file.size,
          font.sha256,
        );
      } catch (error) {
        unlinkSync(path.join(root, 'media', filename));
        throw error;
      }
      res.status(201).json({
        id,
        family,
        format,
        bytes: font.bytes,
        url: `/api/fonts/${id}/file`,
      });
    },
  );
  app.delete('/api/fonts/:id', accounts.administrator, (req, res) => {
    const font = db
      .prepare('SELECT filename FROM custom_fonts WHERE id=?')
      .get(req.params.id);
    if (!font) throw fail(404, 'Font not found');
    const usedInDraft = allRecords('slide').some((slide) =>
      slide.layers.some((layer) => layer.fontId === req.params.id),
    );
    const usedInPublished = allRecords('playlist').some((playlist) =>
      playlist.published?.assets?.some(
        (asset) => asset.kind === 'font' && asset.id === req.params.id,
      ),
    );
    if (usedInDraft || usedInPublished)
      throw fail(
        409,
        'Remove this font from slides and published playlists first',
      );
    db.exec('SAVEPOINT font_delete');
    try {
      db.prepare('DELETE FROM custom_fonts WHERE id=?').run(req.params.id);
      try {
        unlinkSync(path.join(root, 'media', font.filename));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      db.exec('RELEASE font_delete');
    } catch (error) {
      db.exec('ROLLBACK TO font_delete; RELEASE font_delete');
      throw error;
    }
    res.json({ ok: true });
  });
  async function storeImageAsset(
    input,
    originalName,
    folderId,
    slideGrants,
    options = {},
  ) {
    let buffer, info, uhd;
    try {
      const source = sharp(input, {
        limitInputPixels: false,
        animated: true,
      });
      const metadata = await source.metadata();
      const encode = (size) =>
        sharp(input, { limitInputPixels: false, animated: true })
          .rotate()
          .resize({
            width: size,
            height: size,
            fit: 'inside',
            withoutEnlargement: true,
          })
          .webp({
            quality: 88,
            effort: 4,
            loop: metadata.loop ?? 0,
            ...(metadata.delay ? { delay: metadata.delay } : {}),
          })
          .toBuffer({ resolveWithObject: true });
      const result = await encode(IMAGE_LONG_SIDE);
      buffer = result.data;
      info = result.info;
      // 4K slides use a second, larger copy on 4K screens. Skip it when the
      // source adds nothing over the standard copy, and for animations, which
      // would multiply player memory for little visible gain.
      const sourceLong = Math.max(metadata.width || 0, metadata.height || 0);
      if ((metadata.pages || 1) === 1 && sourceLong > IMAGE_LONG_SIDE)
        uhd = await encode(IMAGE_UHD_LONG_SIDE);
    } catch {
      throw fail(400, 'Use a valid image under 15 MB');
    }
    const id = randomUUID();
    const filename = `${id}.webp`;
    const uhdFilename = uhd ? `${randomUUID()}.webp` : null;
    if (folderId) requireRecord('folder', folderId);
    const written = [];
    let asset;
    try {
      writeFileSync(path.join(root, 'media', filename), buffer);
      written.push(filename);
      if (uhd) {
        writeFileSync(path.join(root, 'media', uhdFilename), uhd.data);
        written.push(uhdFilename);
      }
      db.exec('SAVEPOINT image_asset');
      try {
        asset = put('asset', {
          id,
          filename,
          name: originalName.slice(0, 200),
          width: info.width,
          height: info.height,
          bytes: buffer.length,
          sha256: hash(buffer),
          url: `/media/${filename}`,
          ...(uhd
            ? {
                uhd: {
                  filename: uhdFilename,
                  url: `/media/${uhdFilename}`,
                  width: uhd.info.width,
                  height: uhd.info.height,
                  bytes: uhd.data.length,
                  sha256: hash(uhd.data),
                },
              }
            : {}),
          tags: [],
          folderId,
          createdAt: new Date().toISOString(),
          ...(options.hidden ? { hidden: true, source: options.source } : {}),
        });
        for (const grant of slideGrants)
          db.prepare(
            'INSERT OR IGNORE INTO resource_grants VALUES (?,?,?,?)',
          ).run('asset', id, grant.userId, grant.groupId);
        db.exec('RELEASE image_asset');
      } catch (error) {
        db.exec('ROLLBACK TO image_asset; RELEASE image_asset');
        throw error;
      }
    } catch (error) {
      for (const name of written)
        try {
          unlinkSync(path.join(root, 'media', name));
        } catch (cleanupError) {
          if (cleanupError.code !== 'ENOENT')
            console.error(
              'Unused image file could not be removed',
              cleanupError,
            );
        }
      throw error;
    }
    return asset;
  }
  app.post('/api/assets', admin, upload.single('file'), async (req, res) => {
    if (!req.file) throw fail(400, 'Choose an image');
    const { folderId = null } = assetPatchSchema.parse({
      folderId: req.body.folderId || null,
    });
    if (folderId) requireRecord('folder', folderId);
    const shareWithSlideId = req.body.shareWithSlideId || '';
    let slideGrants = [];
    if (shareWithSlideId) {
      requireRecord('slide', shareWithSlideId);
      if (!canShare(req.user, 'slide', shareWithSlideId))
        throw fail(403, 'Only the slide owner or admin can share its audience');
      slideGrants = grants('slide', shareWithSlideId);
    }
    const asset = await storeImageAsset(
      req.file.buffer,
      req.file.originalname,
      folderId,
      slideGrants,
    );
    res.status(201).json(asset);
  });
  function validateFolder(id) {
    if (id) requireRecord('folder', id);
  }
  function folderName(body, currentId) {
    const folder = folderSchema.parse(body);
    validateFolder(folder.parentId);
    if (currentId && folder.parentId) {
      let parent = folder.parentId;
      const visited = new Set();
      while (parent && !visited.has(parent)) {
        if (parent === currentId)
          throw fail(400, 'A folder cannot be moved inside itself');
        visited.add(parent);
        parent = allRecords('folder').find((f) => f.id === parent)?.parentId;
      }
    }
    if (
      list('folder').some(
        (f) =>
          f.id !== currentId &&
          f.name.toLowerCase() === folder.name.toLowerCase(),
      )
    )
      throw fail(409, 'A folder with that name already exists');
    return folder;
  }
  app.post('/api/folders', administrator, (req, res) =>
    res
      .status(201)
      .json(put('folder', { ...folderName(req.body), id: randomUUID() })),
  );
  app.put('/api/folders/:id', administrator, (req, res) => {
    requireRecord('folder', req.params.id);
    res.json(
      put('folder', {
        ...folderName(req.body, req.params.id),
        id: req.params.id,
      }),
    );
  });
  app.delete('/api/folders/:id', administrator, (req, res) => {
    requireRecord('folder', req.params.id);
    if (allRecords('folder').some((f) => f.parentId === req.params.id))
      throw fail(409, 'Move subfolders out of this folder before deleting it');
    if (allRecords('asset').some((a) => a.folderId === req.params.id))
      throw fail(409, 'Move the media out of this folder before deleting it');
    remove('folder', req.params.id);
    res.json({ ok: true });
  });
  app.patch('/api/assets/:id', admin, (req, res) => {
    const asset = publicAsset(requireRecord('asset', req.params.id));
    const patch = assetPatchSchema.parse(req.body);
    validateFolder(patch.folderId);
    res.json(put('asset', { ...asset, ...patch }));
  });
  app.post('/api/assets/batch', admin, (req, res) => {
    const patch = assetBatchSchema.parse(req.body);
    const assets = patch.ids.map((id) =>
      publicAsset(requireRecord('asset', id)),
    );
    if (
      patch.action === 'delete' &&
      assets.some((asset) => !canShare(req.user, 'asset', asset.id))
    )
      throw fail(403, 'Only the media owner or admin can delete media');
    validateFolder(patch.folderId);
    const deletedIds = new Set(
      patch.action === 'delete' ? assets.map((asset) => asset.id) : [],
    );
    const markRemoved = (slide) => {
      let changed = false;
      const layers = slide.layers.map((layer) => {
        if (
          !['image', 'video'].includes(layer.type) ||
          layer.removedMedia ||
          !deletedIds.has(layer.assetId)
        )
          return layer;
        changed = true;
        return { ...layer, removedMedia: true };
      });
      return changed
        ? { ...slide, layers, updatedAt: new Date().toISOString() }
        : slide;
    };
    const updated = assets.map((a) => ({
      ...a,
      ...(patch.folderId !== undefined ? { folderId: patch.folderId } : {}),
      tags: [...new Set([...a.tags, ...patch.addTags])].filter(
        (t) => !patch.removeTags.includes(t),
      ),
    }));
    if (updated.some((a) => a.tags.length > 30))
      throw fail(400, 'A media file can have at most 30 tags');
    // Validate the entire selection before making any changes.
    db.exec('BEGIN IMMEDIATE');
    try {
      if (patch.action === 'delete') {
        for (const slide of allRecords('slide')) {
          const updatedSlide = markRemoved(slide);
          if (updatedSlide !== slide)
            db.prepare(
              "UPDATE records SET body=? WHERE kind='slide' AND id=?",
            ).run(JSON.stringify(updatedSlide), slide.id);
        }
        for (const playlist of allRecords('playlist')) {
          const published = playlist.published;
          if (!published) continue;
          let changed = false;
          const items = published.items.map((item) => {
            const slide = item.slide && markRemoved(item.slide);
            if (slide !== item.slide) changed = true;
            return slide === item.slide ? item : { ...item, slide };
          });
          const publishedAssets = (published.assets || []).filter(
            (asset) =>
              !deletedIds.has(asset.id) &&
              !deletedIds.has(asset.id.replace(/-poster$/, '')),
          );
          if (
            !changed &&
            publishedAssets.length === (published.assets || []).length
          )
            continue;
          playlist.published = {
            ...published,
            revision: randomUUID(),
            publishedAt: new Date().toISOString(),
            items,
            assets: publishedAssets,
          };
          db.prepare(
            "UPDATE records SET body=? WHERE kind='playlist' AND id=?",
          ).run(JSON.stringify(playlist), playlist.id);
        }
      }
      for (const a of updated) {
        if (patch.action === 'delete') {
          remove('asset', a.id);
          db.prepare('DELETE FROM resource_access WHERE kind=? AND id=?').run(
            'asset',
            a.id,
          );
          db.prepare('DELETE FROM resource_grants WHERE kind=? AND id=?').run(
            'asset',
            a.id,
          );
        } else put('asset', a);
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    if (patch.action === 'delete')
      for (const name of assets.flatMap(assetFiles)) {
        try {
          unlinkSync(path.join(root, 'media', name));
        } catch (error) {
          if (error.code !== 'ENOENT')
            console.error('Unused media file could not be removed', error);
        }
      }
    res.json({ ok: true, count: assets.length });
  });
  app.get(
    '/media/:filename',
    (req, res, next) => {
      const user = session(req, res);
      if (user) {
        res.locals.userMedia = true;
        const font = db
          .prepare('SELECT 1 FROM custom_fonts WHERE filename=?')
          .get(req.params.filename);
        if (font) return next();
        const asset = allRecords('asset').find((a) =>
          assetFiles(a).includes(req.params.filename),
        );
        if (!asset || !accounts.canViewAsset(user, asset.id))
          return res.status(404).json({ error: 'Not found' });
        return next();
      }
      player(req, res, () => {
        if (!req.device.approved)
          return res.status(403).json({ error: 'Approval required' });
        const p = get('playlist', req.device.playlistId || '');
        if (
          !p?.published?.assets.some(
            (a) =>
              a.filename === req.params.filename ||
              a.uhd?.filename === req.params.filename,
          )
        )
          return res.status(403).json({ error: 'Asset not assigned' });
        next();
      });
    },
    (req, res) => {
      if (
        !/^[a-f0-9-]{36}\.(?:webp|mp4|woff2|woff|ttf|otf)$/.test(
          req.params.filename,
        ) ||
        !existsSync(path.join(root, 'media', req.params.filename))
      )
        throw fail(404, 'Not found');
      res.set(
        'Cache-Control',
        res.locals.userMedia
          ? 'private, no-store'
          : 'private, max-age=31536000, immutable',
      );
      const format = path.extname(req.params.filename).slice(1);
      res.type(
        format === 'mp4'
          ? 'video/mp4'
          : fontFormats[format]?.mime || 'image/webp',
      );
      res.sendFile(path.join(root, 'media', req.params.filename));
    },
  );
  app.post('/api/player/enroll', rateLimit, (req, res) => {
    const { name, siteNumber, wireguardPublicKey, enrollmentToken } = z
      .object({
        name: z.string().trim().min(1).max(100),
        siteNumber: siteNumberSchema.optional(),
        wireguardPublicKey: z.string().max(44).optional(),
        enrollmentToken: z
          .string()
          .regex(/^[a-f0-9]{64}$/)
          .optional(),
      })
      .parse(req.body);
    if (wireguardPublicKey && !enrollmentToken)
      throw fail(
        400,
        'Managed enrollment requires a persistent enrollment token',
      );
    if (wireguardPublicKey) {
      const previous = list('device').find(
        (d) => d.wireguardPublicKey === wireguardPublicKey,
      );
      if (previous && previous.tokenHash === hash(enrollmentToken))
        return res.status(200).json({
          id: previous.id,
          token: enrollmentToken,
          code: previous.code,
        });
    }
    if (siteNumber) siteByNumber(db, siteNumber);
    managedVpn.validateEnrollment(wireguardPublicKey);
    for (const d of list('device'))
      if (!d.approved && Date.now() - Date.parse(d.createdAt) > 86400000)
        remove('device', d.id);
    if (list('device').filter((d) => !d.approved).length >= 50)
      throw fail(429, 'Too many pending devices');
    const token = wireguardPublicKey ? enrollmentToken : secret();
    if (list('device').some((d) => d.tokenHash === hash(token)))
      throw fail(409, 'Enrollment token already in use');
    const code = randomBytes(4).toString('hex').toUpperCase();
    const device = put('device', {
      id: randomUUID(),
      name,
      code,
      tokenHash: hash(token),
      approved: false,
      siteId: null,
      requestedSiteNumber: siteNumber || null,
      playlistId: null,
      rotation: 0,
      blank: false,
      createdAt: new Date().toISOString(),
      lastSeen: null,
      status: null,
      command: null,
      ...(wireguardPublicKey ? { wireguardPublicKey } : {}),
    });
    res.status(201).json({ id: device.id, token, code });
  });
  app.post('/api/devices/:id/approve', admin, (req, res) => {
    // Pending screens have no resource grants yet. Authorize this one operation
    // against the requested site's membership, without granting pending edits.
    const row = db
      .prepare("SELECT body FROM records WHERE kind='device' AND id=?")
      .get(req.params.id);
    if (!row) throw fail(404, 'Not found');
    const device = JSON.parse(row.body);
    const { code, siteId } = z
      .object({ code: z.string(), siteId: z.uuid().nullable().optional() })
      .parse(req.body);
    const administrator = req.user.role === 'admin';
    const requestedSite = db
      .prepare('SELECT * FROM sites WHERE siteNumber=?')
      .get(device.requestedSiteNumber || '');
    if (
      !administrator &&
      (!requestedSite ||
        requestedSite.archivedAt ||
        !siteMember(db, req.user, requestedSite))
    )
      throw fail(403, 'Store membership is required to approve this screen');
    if (!administrator && device.approved)
      throw fail(409, 'This screen is already approved');
    const assigned =
      siteId === undefined
        ? device.siteId || (!administrator && requestedSite?.id) || null
        : siteId;
    if (!administrator && assigned !== requestedSite.id)
      throw fail(403, 'Approve this screen only for its requested store');
    if (device.code !== code.trim().toUpperCase())
      throw fail(400, 'Pairing code does not match');
    if (device.approved && assigned !== (device.siteId || null))
      throw fail(409, 'An approved screen cannot be moved through pairing');
    const site = assigned ? requireActiveSite(db, assigned) : null;
    if (!assigned && db.prepare('SELECT COUNT(*) AS n FROM sites').get().n)
      throw fail(400, 'Choose a site before approving this screen');
    const saved = siteTransaction(db, () => {
      const next = {
        ...device,
        siteId: assigned,
        siteRevision: device.siteRevision || (assigned ? 1 : 0),
        approved: true,
      };
      db.prepare("UPDATE records SET body=? WHERE kind='device' AND id=?").run(
        JSON.stringify(next),
        device.id,
      );
      if (!device.approved) {
        grantScreenSiteAccess(db, device.id, site);
        auditSite(
          db,
          req.user,
          'screen-approved',
          'device',
          device.id,
          null,
          assigned,
        );
      }
      return next;
    });
    res.json(publicDevice(saved));
  });
  app.post('/api/devices/:id/site', administrator, (req, res) => {
    const device = requireRecord('device', req.params.id);
    const { siteId } = z.object({ siteId: z.uuid() }).strict().parse(req.body);
    const site = requireActiveSite(db, siteId);
    if (!device.approved) throw fail(400, 'Assign the site during pairing');
    if (device.siteId && device.siteId !== siteId)
      throw fail(
        409,
        'Use the reviewed screen transfer to move this screen to another site',
      );
    if (!device.siteId && !supportsSiteVersion(device.status?.version))
      throw fail(
        409,
        'Upgrade this player to 0.15.1 or newer and wait for its heartbeat before assigning a site',
      );
    const saved = siteTransaction(db, () => {
      const next = put('device', {
        ...device,
        siteId,
        siteRevision: device.siteId
          ? device.siteRevision || 0
          : (device.siteRevision || 0) + 1,
      });
      grantScreenSiteAccess(db, device.id, site);
      if (!device.siteId)
        auditSite(
          db,
          req.user,
          'screen-site-assigned',
          'device',
          device.id,
          null,
          siteId,
        );
      return next;
    });
    res.json(publicDevice(saved));
  });
  app.put('/api/devices/:id', admin, (req, res) => {
    const device = requireRecord('device', req.params.id);
    const patch = deviceSchema.parse(req.body);
    if (patch.playlistId) requireRecord('playlist', patch.playlistId);
    res.json(publicDevice(put('device', { ...device, ...patch })));
  });
  app.post('/api/devices/:id/command', admin, (req, res) => {
    const device = requireRecord('device', req.params.id);
    if (!device.approved) throw fail(400, 'Approve device first');
    const { type } = z
      .object({ type: z.enum(['refresh', 'reboot']) })
      .parse(req.body);
    device.command = {
      id: randomUUID(),
      type,
      createdAt: new Date().toISOString(),
    };
    put('device', device);
    res.json({ ok: true });
  });
  app.delete('/api/devices/:id', administrator, async (req, res) => {
    requireRecord('device', req.params.id);
    remove('device', req.params.id);
    recovery.remove(req.params.id);
    await managedVpn.revoked();
    res.json({ ok: true });
  });
  function feedVisibleToDevice(device, id) {
    const feed = allRecords('data-feed').find((item) => item.id === id);
    if ((feed?.siteId || null) !== (device.siteId || null)) return false;
    const audiences = grants('device', device.id);
    const owner = db
      .prepare('SELECT ownerId FROM resource_access WHERE kind=? AND id=?')
      .get('device', device.id)?.ownerId;
    if (owner) audiences.push({ userId: owner, groupId: '' });
    return (
      audiences.length > 0 &&
      audiences.every((a) =>
        a.userId
          ? accounts.can(
              db.prepare('SELECT * FROM users WHERE id=?').get(a.userId),
              'data-feed',
              id,
            )
          : accounts.groupCan(a.groupId, 'data-feed', id),
      )
    );
  }
  mountSiteTransfers(app, {
    db,
    administrator,
    requireRecord,
    put,
    publicDevice,
    allRecords,
    dataFeeds,
  });
  app.post('/api/player/sync', player, (req, res) => {
    const status = z
      .object({
        revision: z.string().nullable().optional(),
        siteAck: z
          .number()
          .int()
          .min(0)
          .max(Number.MAX_SAFE_INTEGER)
          .optional(),
        error: z.string().max(500).nullable().optional(),
        version: z.string().max(50).optional(),
        uptime: z.number().nonnegative().optional(),
        recovery: z
          .enum(['standby', 'starting', 'hotspot', 'reconnecting', 'error'])
          .nullable()
          .optional(),
        commandAck: z.string().nullable().optional(),
        playback: z
          .object({
            phase: z.enum([
              'playing',
              'preparing',
              'waiting',
              'blank',
              'empty',
              'unpaired',
              'stalled',
            ]),
            error: z.string().max(500).nullable().optional(),
            slideId: z.string().max(100).nullable().optional(),
            preparationMs: z.number().min(0).max(1e12).optional(),
            missedDeadlines: z.number().min(0).max(1e12).optional(),
          })
          .nullable()
          .optional(),
      })
      .parse(req.body);
    const device = req.device;
    device.status = status;
    device.lastSeen = new Date().toISOString();
    if (status.commandAck === device.command?.id) device.command = null;
    if ((status.siteAck || 0) > (device.siteRevision || 0))
      throw fail(400, 'Site acknowledgement is ahead of the server assignment');
    if (
      device.siteTransfer &&
      !device.siteTransfer.clearedAt &&
      status.siteAck === device.siteRevision
    ) {
      siteTransaction(db, () => {
        device.siteTransfer = {
          ...device.siteTransfer,
          clearedAt: new Date().toISOString(),
        };
        put('device', device);
        auditSite(
          db,
          { ...device, kind: 'device' },
          'screen-site-cleared',
          'device',
          device.id,
          device.siteTransfer.fromSiteId,
          device.siteId,
        );
      });
    } else put('device', device);
    if (!device.approved)
      return res.json({ approved: false, code: device.code });
    const published = dataFeeds.resolveSites(
      device.playlistId ? get('playlist', device.playlistId)?.published : null,
      device.siteId,
      (id) => feedVisibleToDevice(device, id),
    );
    res.json({
      approved: true,
      siteId: device.siteId || null,
      siteRevision: device.siteRevision || 0,
      siteNumber: device.siteId
        ? db
            .prepare('SELECT siteNumber FROM sites WHERE id=?')
            .get(device.siteId)?.siteNumber || null
        : null,
      blank: device.blank,
      rotation: device.rotation,
      command: device.command,
      weather: weather.forManifest(published),
      dataFeeds: dataFeeds.snapshots(published, (id) =>
        feedVisibleToDevice(device, id),
      ),
      manifest: {
        ...(published || {
          schemaVersion: 2,
          revision: 'empty',
          name: 'No published playlist',
          items: [],
          assets: [],
        }),
        stocks: stocks.forManifest(published),
      },
    });
  });
  audit.install(app, administrator, (kind, item) => {
    if (kind === 'slide') {
      slideSchema.parse(item);
      dataFeeds.validateLayers(item, accounts.context.getStore()?.user);
      checkImages(item, accounts.context.getStore()?.user);
      checkFonts(item);
    } else {
      playlistSchema.parse(item);
      for (const entry of item.items) requireRecord('slide', entry.slideId);
      for (const entry of item.published?.items || []) {
        dataFeeds.validateLayers(
          entry.slide,
          accounts.context.getStore()?.user,
        );
        checkImages(entry.slide, accounts.context.getStore()?.user);
        checkFonts(entry.slide);
      }
    }
    organization.validateFolder(
      kind,
      item.folderId,
      accounts.context.getStore()?.user,
    );
    if (
      item.managingGroupId &&
      !db.prepare('SELECT 1 FROM groups WHERE id=?').get(item.managingGroupId)
    )
      throw fail(409, 'The managing group no longer exists');
  });
  app.use('/api', (req, res) =>
    res.status(404).json({ error: 'Endpoint not found' }),
  );
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status =
      err instanceof z.ZodError
        ? 400
        : err.code === 'LIMIT_FILE_SIZE'
          ? 413
          : err instanceof multer.MulterError
            ? 400
            : err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({
      ...(req.path.startsWith('/api/data-feeds')
        ? {
            code:
              err instanceof z.ZodError || err.type === 'entity.parse.failed'
                ? 'INVALID_PAYLOAD'
                : status === 413
                  ? 'PAYLOAD_TOO_LARGE'
                  : /^[A-Z_]+$/.test(err.code || '')
                    ? err.code
                    : status === 404
                      ? 'NOT_FOUND'
                      : status === 403
                        ? 'FORBIDDEN'
                        : 'REQUEST_FAILED',
          }
        : {}),
      error:
        err instanceof z.ZodError
          ? err.issues
              .map((i) => `${i.path.join('.')}: ${i.message}`)
              .join('; ')
          : status === 500
            ? 'Server error'
            : err.message,
    });
  });
  return {
    app,
    db,
    seedInitialAdmin: accounts.seedInitialAdmin,
    close: () => {
      videos.close();
      weather.close();
      stocks.close();
      zipLookup.close();
      managedVpn.close();
    },
  };
}
