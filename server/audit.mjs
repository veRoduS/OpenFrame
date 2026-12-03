import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { siteTransaction } from './sites.mjs';

const fail = (status, message) => Object.assign(new Error(message), { status });
const keys = {
  records: ['kind', 'id'],
  resource_grants: ['kind', 'id', 'userId', 'groupId'],
  resource_permissions: ['kind', 'id', 'userId', 'groupId'],
  resource_management: ['kind', 'id'],
  resource_access: ['kind', 'id'],
  resource_public: ['kind', 'id'],
  users: ['id'],
  groups: ['id'],
  memberships: ['groupId', 'userId'],
  user_home_preferences: ['userId'],
  custom_fonts: ['id'],
  sites: ['id'],
  settings: ['key'],
  data_feed_applications: ['id'],
  data_feed_tokens: ['id'],
  data_feed_application_tokens: ['id'],
};
export function createAudit(db) {
  const context = new AsyncLocalStorage();
  db.exec(`CREATE TABLE IF NOT EXISTS app_audit (
    sequence INTEGER PRIMARY KEY AUTOINCREMENT, requestId TEXT NOT NULL, createdAt TEXT NOT NULL,
    actorId TEXT NOT NULL, actorName TEXT NOT NULL, action TEXT NOT NULL, tableName TEXT NOT NULL,
    resourceKind TEXT NOT NULL, resourceId TEXT NOT NULL, resourceName TEXT NOT NULL,
    beforeJson TEXT, afterJson TEXT);
    CREATE INDEX IF NOT EXISTS app_audit_request ON app_audit(requestId,sequence);`);
  db.function('audit_request', () => context.getStore()?.id || '');
  db.function(
    'audit_actor',
    () =>
      context.getStore()?.req.user?.id ||
      context.getStore()?.req.auditActor?.id ||
      'system-api',
  );
  db.function('audit_name', () => {
    const req = context.getStore()?.req;
    return (
      req?.auditActor?.name ||
      req?.user?.name ||
      req?.user?.username ||
      (req?.device ? `Player: ${req.device.name}` : 'System / API')
    );
  });
  db.function('audit_action', () => context.getStore()?.action || '');
  db.function('audit_safe', (table, value) => {
    if (!value) return null;
    const row = JSON.parse(value);
    if (table === 'users')
      return JSON.stringify(
        Object.fromEntries(
          ['id', 'username', 'name', 'role', 'disabled'].map((k) => [
            k,
            row[k],
          ]),
        ),
      );
    if (table.endsWith('_tokens')) {
      delete row.digest;
      delete row.tokenHash;
      delete row.lastUsedAt;
    }
    if (table === 'settings') return JSON.stringify({ key: row.key });
    if (table === 'records') {
      let body;
      try {
        body = typeof row.body === 'string' ? JSON.parse(row.body) : row.body;
      } catch {
        body = { id: row.id, name: 'Invalid saved record' };
      }
      row.body = JSON.stringify(body);
      if (
        ![
          'slide',
          'playlist',
          'slide-folder',
          'playlist-folder',
          'folder',
          'asset',
        ].includes(row.kind)
      ) {
        row.body = JSON.stringify(
          Object.fromEntries(
            [
              'id',
              'name',
              'siteId',
              'playlistId',
              'approved',
              'rotation',
              'blank',
              'managingGroupId',
              'fields',
              'command',
              'siteRevision',
              'siteTransfer',
            ]
              .filter((k) => body[k] !== undefined)
              .map((k) => [k, body[k]]),
          ),
        );
      }
    }
    return JSON.stringify(row);
  });
  return {
    middleware(req, _res, next) {
      context.run(
        { id: randomUUID(), req, action: `${req.method} ${req.path}` },
        next,
      );
    },
    install(app, administrator, validateRestore) {
      for (const table of Object.keys(keys)) {
        const columns = db
          .prepare(`PRAGMA table_info(${table})`)
          .all()
          .map((c) => c.name)
          .filter(
            (name) =>
              !(
                table === 'data_feed_application_tokens' &&
                ['siteId', 'siteIds'].includes(name)
              ),
          );
        if (!columns.length) continue;
        const row = (prefix) =>
          `audit_safe('${table}',json_object(${columns.map((c) => `'${c}',${prefix}.${c}`).join(',')}))`;
        for (const operation of ['INSERT', 'UPDATE', 'DELETE']) {
          const existing = `(SELECT ${row('previous')} FROM ${table} previous WHERE ${keys[table].map((k) => `previous.${k}=NEW.${k}`).join(' AND ')})`;
          const before = operation === 'INSERT' ? existing : row('OLD');
          const after = operation === 'DELETE' ? 'NULL' : row('NEW');
          const prefix = operation === 'DELETE' ? 'OLD' : 'NEW';
          const kind =
            table === 'records' || table.startsWith('resource_')
              ? `${prefix}.kind`
              : `'${table}'`;
          const id = columns.includes('id')
            ? `${prefix}.id`
            : columns.includes('userId')
              ? `${prefix}.userId`
              : `${prefix}.key`;
          const name =
            table === 'records'
              ? `COALESCE(json_extract(${prefix}.body,'$.name'),${prefix}.id)`
              : columns.includes('name')
                ? `${prefix}.name`
                : id;
          db.exec(`DROP TRIGGER IF EXISTS app_audit_${table}_${operation}`);
          db.exec(`CREATE TEMP TRIGGER app_audit_${table}_${operation} ${operation === 'INSERT' ? 'BEFORE' : 'AFTER'} ${operation} ON ${table}
            WHEN audit_request()<>'' AND (${['settings', 'users'].includes(table) ? '1' : `${before} IS NOT ${after}`})
            BEGIN INSERT INTO app_audit(requestId,createdAt,actorId,actorName,action,tableName,resourceKind,resourceId,resourceName,beforeJson,afterJson)
            VALUES(audit_request(),strftime('%Y-%m-%dT%H:%M:%fZ','now'),audit_actor(),audit_name(),audit_action(),'${table}',${kind},${id},${name},${before},${after}); END;`);
        }
      }
      const canRestore = (rows) =>
        rows.length > 0 &&
        rows.every(
          (r) =>
            (r.tableName === 'records' &&
              ['slide', 'playlist'].includes(r.resourceKind) &&
              r.beforeJson &&
              r.afterJson) ||
            [
              'resource_grants',
              'resource_permissions',
              'resource_management',
            ].includes(r.tableName),
        );
      app.get('/api/audit', administrator, (req, res) => {
        const q = z
          .object({
            search: z.string().max(100).default(''),
            actorId: z.string().max(100).default(''),
            kind: z.string().max(40).default(''),
            action: z.string().max(100).default(''),
            from: z.string().max(30).default(''),
            to: z.string().max(30).default(''),
            before: z.coerce.number().int().positive().optional(),
          })
          .parse(req.query);
        const rows = db
          .prepare(
            `SELECT * FROM app_audit WHERE (?='' OR actorId=?) AND (?='' OR resourceKind=?) AND (?='' OR instr(action,?)>0) AND (?='' OR createdAt>=?) AND (?='' OR createdAt<=?) AND (? IS NULL OR sequence<?) AND (?='' OR instr(lower(resourceName||' '||resourceId||' '||actorName),lower(?))>0) ORDER BY sequence DESC LIMIT 51`,
          )
          .all(
            q.actorId,
            q.actorId,
            q.kind,
            q.kind,
            q.action,
            q.action,
            q.from,
            q.from,
            q.to,
            q.to,
            q.before || null,
            q.before || null,
            q.search,
            q.search,
          );
        const entries = rows
          .slice(0, 50)
          .map(({ beforeJson, afterJson, ...r }) => {
            const request = db
              .prepare('SELECT * FROM app_audit WHERE requestId=?')
              .all(r.requestId);
            return {
              ...r,
              operation: !beforeJson
                ? 'created'
                : !afterJson
                  ? 'deleted'
                  : 'updated',
              canRestore: canRestore(request),
            };
          });
        res.json({
          entries,
          nextCursor: rows.length > 50 ? entries.at(-1).sequence : null,
        });
      });
      // Readable history for slides, playlists and screens, derived from the
      // audit log (no extra storage).
      const parse = (json) => {
        if (!json) return null;
        try {
          const row = JSON.parse(json);
          return typeof row.body === 'string'
            ? { ...row, body: JSON.parse(row.body) }
            : row;
        } catch {
          return null;
        }
      };
      const slideIds = (row) =>
        (row?.body?.items || []).map((i) => i.slideId).filter(Boolean);
      const lastName = (kind, id) =>
        db
          .prepare(
            "SELECT resourceName FROM app_audit WHERE tableName='records' AND resourceKind=? AND resourceId=? ORDER BY sequence DESC LIMIT 1",
          )
          .get(kind, id)?.resourceName || 'an item';
      const subjectName = (grant) =>
        grant.userId
          ? db.prepare('SELECT name FROM users WHERE id=?').get(grant.userId)
              ?.name || 'a user'
          : db.prepare('SELECT name FROM groups WHERE id=?').get(grant.groupId)
              ?.name || 'a group';
      const ignored = new Set([
        'updatedAt',
        'createdAt',
        'revision',
        'siteRevision',
        'siteTransfer',
        // Recorded separately as "Changed managing group".
        'managingGroupId',
      ]);
      const label = (key) =>
        key === 'layers'
          ? 'content'
          : key === 'playlistId'
            ? 'playlist'
            : key.replace(/([A-Z])/g, ' $1').toLowerCase();
      const changedKeys = (before, after) =>
        [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
          (k) =>
            !ignored.has(k) &&
            JSON.stringify(before[k] ?? null) !==
              JSON.stringify(after[k] ?? null),
        );
      const siteName = (id) =>
        db
          .prepare('SELECT siteNumber,name FROM sites WHERE id=?')
          .get(id || '');
      // scope: 'slide' | 'playlist' | 'device'. One event per change that
      // matters to that kind of item (a playlist edit may touch several slides).
      function describe(row, scope) {
        const before = parse(row.beforeJson);
        const after = parse(row.afterJson);
        const base = {
          sequence: row.sequence,
          createdAt: row.createdAt,
          actorId: row.actorId,
          actorName: row.actorName,
        };
        const own = (type, summary, extra = {}) => ({
          ...base,
          type,
          itemId: row.resourceId,
          itemName:
            row.resourceKind === scope
              ? row.resourceName
              : lastName(row.resourceKind, row.resourceId),
          summary,
          ...extra,
        });
        if (row.tableName === 'records' && row.resourceKind === scope) {
          if (!before) {
            const noun = {
              slide: 'slide',
              playlist: 'playlist',
              device: 'screen',
            }[scope];
            return [
              own(
                'created',
                scope === 'device' ? 'Screen enrolled' : `Created ${noun}`,
              ),
            ];
          }
          if (!after)
            return [
              own(
                'deleted',
                scope === 'device' ? 'Removed screen' : `Deleted ${scope}`,
              ),
            ];
          if (scope === 'slide') {
            const changed = changedKeys(before.body, after.body);
            if (!changed.length) return [];
            return [
              own('edited', `Edited ${changed.map(label).join(', ')}`, {
                fields: changed.map(label),
              }),
            ];
          }
          const events = [];
          if (scope === 'playlist') {
            const was = slideIds(before);
            const now = slideIds(after);
            for (const id of new Set(now))
              if (!was.includes(id))
                events.push(
                  own('slide-added', `Added slide ${lastName('slide', id)}`),
                );
            for (const id of new Set(was))
              if (!now.includes(id))
                events.push(
                  own(
                    'slide-removed',
                    `Removed slide ${lastName('slide', id)}`,
                  ),
                );
            if (
              !events.length &&
              JSON.stringify(before.body.items) !==
                JSON.stringify(after.body.items)
            )
              events.push(own('edited', 'Changed slide order or timing'));
            if (before.body.name !== after.body.name)
              events.push(
                own(
                  'renamed',
                  `Renamed from “${before.body.name}” to “${after.body.name}”`,
                ),
              );
            if (
              JSON.stringify(before.body.published) !==
              JSON.stringify(after.body.published)
            )
              events.push(
                own(
                  after.body.published ? 'published' : 'unpublished',
                  after.body.published?.revision
                    ? `Published revision ${after.body.published.revision}`
                    : after.body.published
                      ? 'Published'
                      : 'Unpublished',
                ),
              );
            const rest = changedKeys(before.body, after.body).filter(
              (k) => !['items', 'name', 'published'].includes(k),
            );
            if (rest.length)
              events.push(
                own('edited', `Edited ${rest.map(label).join(', ')}`),
              );
            return events;
          }
          // Screens: name, playlist, approval, rotation, store, commands.
          if (before.body.name !== after.body.name)
            events.push(
              own(
                'renamed',
                `Renamed from “${before.body.name}” to “${after.body.name}”`,
              ),
            );
          if (before.body.playlistId !== after.body.playlistId)
            events.push(
              own(
                'playlist',
                after.body.playlistId
                  ? `Playlist set to ${lastName('playlist', after.body.playlistId)}`
                  : 'Playlist unassigned',
              ),
            );
          if (!before.body.approved && after.body.approved)
            events.push(own('approved', 'Approved screen'));
          if (before.body.siteId !== after.body.siteId) {
            const site = siteName(after.body.siteId);
            events.push(
              own(
                'store',
                site
                  ? `Moved to store ${site.siteNumber} · ${site.name}`
                  : 'Removed from its store',
              ),
            );
          }
          if (before.body.blank !== after.body.blank)
            events.push(
              own(
                'blank',
                after.body.blank
                  ? 'Blanked the screen'
                  : 'Un-blanked the screen',
              ),
            );
          if (
            JSON.stringify(before.body.command) !==
              JSON.stringify(after.body.command) &&
            after.body.command
          )
            events.push(
              own(
                'command',
                `Queued ${after.body.command.type || after.body.command.name || 'a command'}`,
              ),
            );
          const rest = changedKeys(before.body, after.body).filter(
            (k) =>
              ![
                'name',
                'playlistId',
                'approved',
                'siteId',
                'blank',
                'command',
              ].includes(k),
          );
          if (rest.length)
            events.push(own('edited', `Edited ${rest.map(label).join(', ')}`));
          return events;
        }
        if (
          scope === 'slide' &&
          row.tableName === 'records' &&
          row.resourceKind === 'playlist'
        ) {
          const was = new Set(slideIds(before));
          const now = new Set(slideIds(after));
          const events = [];
          const where = (id, type, summary) => ({
            ...base,
            type,
            itemId: id,
            itemName: lastName('slide', id),
            playlistId: row.resourceId,
            playlistName: row.resourceName,
            summary,
          });
          for (const id of now)
            if (!was.has(id))
              events.push(
                where(
                  id,
                  'playlist-added',
                  `Added to playlist ${row.resourceName}`,
                ),
              );
          for (const id of was)
            if (!now.has(id))
              events.push(
                where(
                  id,
                  'playlist-removed',
                  after
                    ? `Removed from playlist ${row.resourceName}`
                    : `Removed by deleting playlist ${row.resourceName}`,
                ),
              );
          return events;
        }
        if (row.resourceKind !== scope) return [];
        if (row.tableName === 'resource_grants') {
          const grant = after || before;
          return [
            own(
              after ? 'shared' : 'unshared',
              `${after ? 'Shared with' : 'Stopped sharing with'} ${subjectName(grant)}`,
            ),
          ];
        }
        if (row.tableName === 'resource_public')
          return [
            own(
              after ? 'public' : 'private',
              after
                ? 'Made public (visible to everyone)'
                : 'Made private again',
            ),
          ];
        if (row.tableName === 'resource_management')
          return [own('managed', 'Changed managing group')];
        return [];
      }
      const scopes = {
        slide: {
          kinds: "('slide','playlist')",
          tables:
            "('records','resource_grants','resource_management','resource_public')",
        },
        playlist: {
          kinds: "('playlist')",
          tables: "('records','resource_grants','resource_management')",
        },
        device: {
          kinds: "('device')",
          tables: "('records','resource_grants')",
        },
      };
      function history(query, res) {
        const q = z
          .object({
            kind: z.enum(['slide', 'playlist', 'device']).default('slide'),
            id: z.string().max(100).default(''),
            before: z.coerce.number().int().positive().optional(),
          })
          .parse(query);
        const scope = scopes[q.kind];
        const entries = [];
        let cursor = q.before || null;
        let more = true;
        while (more && entries.length < 50) {
          const rows = db
            .prepare(
              `SELECT * FROM app_audit WHERE resourceKind IN ${scope.kinds} AND tableName IN ${scope.tables} AND (? IS NULL OR sequence<?) ORDER BY sequence DESC LIMIT 200`,
            )
            .all(cursor, cursor);
          more = rows.length === 200;
          for (const row of rows) {
            cursor = row.sequence;
            for (const event of describe(row, q.kind))
              if (!q.id || event.itemId === q.id) {
                // Merge rapid consecutive edits (e.g. autosave) by one person.
                const last = entries.at(-1);
                if (
                  event.type === 'edited' &&
                  last?.type === 'edited' &&
                  last.itemId === event.itemId &&
                  last.actorId === event.actorId &&
                  Date.parse(last.createdAt) - Date.parse(event.createdAt) <
                    10 * 60 * 1000
                ) {
                  last.count = (last.count || 1) + 1;
                  last.firstAt = event.createdAt;
                  if (last.fields && event.fields) {
                    last.fields = [
                      ...new Set([...last.fields, ...event.fields]),
                    ];
                    last.summary = `Edited ${last.fields.join(', ')}`;
                  }
                } else entries.push(event);
              }
          }
        }
        res.json({ entries, nextCursor: more ? cursor : null });
      }
      app.get('/api/audit/history', administrator, (req, res) =>
        history(req.query, res),
      );
      // Kept for the first slide-history release.
      app.get('/api/audit/slides', administrator, (req, res) =>
        history(
          { kind: 'slide', id: req.query.slideId, before: req.query.before },
          res,
        ),
      );
      app.get('/api/audit/:sequence', administrator, (req, res) => {
        const row = db
          .prepare('SELECT * FROM app_audit WHERE sequence=?')
          .get(z.coerce.number().int().parse(req.params.sequence));
        if (!row) throw fail(404, 'History entry not found');
        res.json({
          ...row,
          before: row.beforeJson ? JSON.parse(row.beforeJson) : null,
          after: row.afterJson ? JSON.parse(row.afterJson) : null,
          related: db
            .prepare(
              'SELECT sequence,resourceName,resourceKind,action FROM app_audit WHERE requestId=? ORDER BY sequence',
            )
            .all(row.requestId),
          beforeJson: undefined,
          afterJson: undefined,
        });
      });
      app.post('/api/audit/:sequence/revert', administrator, (req, res) => {
        const entry = db
          .prepare('SELECT * FROM app_audit WHERE sequence=?')
          .get(z.coerce.number().int().parse(req.params.sequence));
        if (!entry) throw fail(404, 'History entry not found');
        const rows = db
          .prepare(
            'SELECT * FROM app_audit WHERE requestId=? ORDER BY sequence DESC',
          )
          .all(entry.requestId);
        if (!canRestore(rows))
          throw fail(
            409,
            'This operation cannot be restored automatically. Account, device, upload, deletion and configuration history is audit-only.',
          );
        context.getStore().action = `REVERT ${entry.requestId}`;
        siteTransaction(db, () => {
          for (const row of rows) {
            const before = row.beforeJson && JSON.parse(row.beforeJson),
              after = row.afterJson && JSON.parse(row.afterJson);
            const target = after || before,
              columns = keys[row.tableName];
            const where = columns.map((c) => `${c}=?`).join(' AND ');
            const values = columns.map((c) => target[c]);
            const current = db
              .prepare(`SELECT * FROM ${row.tableName} WHERE ${where}`)
              .get(...values);
            if (JSON.stringify(current || null) !== JSON.stringify(after))
              throw fail(
                409,
                'This item has newer changes. Review its current state before restoring.',
              );
            if (row.tableName === 'records')
              validateRestore(row.resourceKind, JSON.parse(before.body));
            else {
              if (
                !db
                  .prepare('SELECT 1 FROM records WHERE kind=? AND id=?')
                  .get(target.kind, target.id)
              )
                throw fail(409, 'The shared item no longer exists');
              if (
                before?.groupId &&
                !db
                  .prepare('SELECT 1 FROM groups WHERE id=?')
                  .get(before.groupId)
              )
                throw fail(409, 'The group no longer exists');
              if (
                before?.userId &&
                !db.prepare('SELECT 1 FROM users WHERE id=?').get(before.userId)
              )
                throw fail(409, 'The user no longer exists');
            }
            if (before) {
              const fields = Object.keys(before);
              db.prepare(
                `INSERT OR REPLACE INTO ${row.tableName}(${fields.join(',')}) VALUES (${fields.map(() => '?').join(',')})`,
              ).run(...fields.map((c) => before[c]));
            } else
              db.prepare(`DELETE FROM ${row.tableName} WHERE ${where}`).run(
                ...values,
              );
          }
        });
        res.json({ ok: true });
      });
    },
  };
}
