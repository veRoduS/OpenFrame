import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.mjs';
import { staleReport } from '../server/stale.mjs';

const day = 24 * 60 * 60 * 1000;

void test('stale report lists unused slides, playlists and media by age and removal time', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'of-stale-'));
  const instance = createApp({ dataDir: directory });
  const server = instance.app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    instance.close();
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
    instance.db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  let cookie = '';
  const call = async (route, method = 'GET', body) => {
    const response = await fetch(origin + route, {
      method,
      headers: { cookie, 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (response.headers.get('set-cookie'))
      cookie = response.headers.get('set-cookie').split(';')[0];
    return { status: response.status, data: await response.json() };
  };
  await call('/api/setup', 'POST', { password: 'stale-test-password' });
  const slide = (name) =>
    call('/api/slides', 'POST', {
      name,
      width: 1920,
      height: 1080,
      background: '#ffffff',
      layers: [],
    }).then((r) => r.data);
  const unused = await slide('Never used');
  const kept = await slide('In a playlist');
  const dropped = await slide('Dropped');
  const lobby = (
    await call('/api/playlists', 'POST', {
      name: 'Lobby',
      items: [
        { slideId: kept.id, duration: 10 },
        { slideId: dropped.id, duration: 10 },
      ],
    })
  ).data;
  await call(`/api/playlists/${lobby.id}`, 'PUT', {
    ...lobby,
    items: [{ slideId: kept.id, duration: 10 }],
  });
  const db = instance.db;
  const asset = (id, extra = {}) =>
    db.prepare("INSERT INTO records VALUES ('asset',?,?)").run(
      id,
      JSON.stringify({
        id,
        name: id,
        url: `/media/${id}.webp`,
        createdAt: new Date().toISOString(),
        ...extra,
      }),
    );
  asset('loose-image');
  asset('imported-image', { hidden: true, slideId: unused.id });
  const ids = (now) =>
    Object.fromEntries(
      staleReport(db, now).items.map((i) => [i.id, `${i.kind}:${i.reason}`]),
    );
  // Brand new: nothing is stale yet.
  assert.deepEqual(ids(Date.now()), {});
  // After a week, never-used items are stale; the dropped slide is not yet.
  const week = ids(Date.now() + 8 * day);
  assert.equal(week[unused.id], 'slide:never-used');
  assert.equal(week[lobby.id], 'playlist:never-used');
  assert.equal(week[kept.id], undefined);
  assert.equal(week['loose-image'], 'media:never-used');
  assert.equal(
    week['imported-image'],
    undefined,
    'imported pictures belong to their slide',
  );
  assert.equal(week[dropped.id], undefined);
  // After 90 days the dropped slide is stale too, as removed.
  const later = ids(Date.now() + 91 * day);
  assert.equal(later[dropped.id], 'slide:removed');
  assert.equal(later[kept.id], undefined);
  // Admin-only route.
  assert.equal((await call('/api/stale')).status, 200);
  cookie = '';
  assert.equal((await call('/api/stale')).status, 401);
});
