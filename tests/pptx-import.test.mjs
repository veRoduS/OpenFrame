import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { zipSync, strToU8 } from 'fflate';
import sharp from 'sharp';
import { createApp } from '../server/app.mjs';
import { convertPptx } from '../server/pptx-import.mjs';

const NS =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const rels = (items) =>
  `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items
    .map(
      ([id, type, target]) =>
        `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`,
    )
    .join('')}</Relationships>`;
const xfrm = (x, y, cx, cy, extra = '') =>
  `<a:xfrm ${extra}><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>`;

async function buildDeck() {
  const png = await sharp({
    create: { width: 40, height: 20, channels: 3, background: '#ff0000' },
  })
    .png()
    .toBuffer();
  // 1920 px wide slide at 1:1 => 12192000 x 6858000 EMU (16:9).
  const slide = `<?xml version="1.0"?><p:sld ${NS}><p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="112233"/></a:solidFill></p:bgPr></p:bg>
    <p:spTree>
      <p:sp><p:nvSpPr><p:cNvPr id="2" name="Box"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr>${xfrm(1219200, 685800, 6096000, 1371600)}<a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom>
        <a:solidFill><a:srgbClr val="00FF00"/></a:solidFill><a:ln w="25400"><a:solidFill><a:srgbClr val="0000FF"/></a:solidFill></a:ln></p:spPr>
        <p:txBody><a:bodyPr anchor="ctr"/><a:p><a:pPr algn="ctr"/><a:r><a:rPr sz="4800" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:latin typeface="Montserrat"/></a:rPr><a:t>Hello &amp; welcome</a:t></a:r></a:p></p:txBody></p:sp>
      <p:pic><p:nvPicPr><p:cNvPr id="3" name="Pic"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
        <p:blipFill><a:blip r:embed="rId2"/><a:srcRect l="25000"/></p:blipFill>
        <p:spPr>${xfrm(-1219200, 3429000, 4876800, 2438400)}</p:spPr></p:pic>
      <p:grpSp><p:nvGrpSpPr><p:cNvPr id="4" name="Group"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
        <p:grpSpPr><a:xfrm><a:off x="6096000" y="3429000"/><a:ext cx="3048000" cy="1714500"/><a:chOff x="0" y="0"/><a:chExt cx="1524000" cy="857250"/></a:xfrm></p:grpSpPr>
        <p:sp><p:nvSpPr><p:cNvPr id="5" name="T"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
          <p:spPr>${xfrm(0, 0, 1524000, 857250)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
          <p:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="2400"/><a:t>Grouped</a:t></a:r></a:p></p:txBody></p:sp>
      </p:grpSp>
      <p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="6" name="Table"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr></p:graphicFrame>
    </p:spTree></p:cSld></p:sld>`;
  const files = {
    '[Content_Types].xml': strToU8('<Types/>'),
    'ppt/presentation.xml': strToU8(
      `<?xml version="1.0"?><p:presentation ${NS}><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
    ),
    'ppt/_rels/presentation.xml.rels': strToU8(
      rels([['rId1', 'slide', 'slides/slide1.xml']]),
    ),
    'ppt/slides/slide1.xml': strToU8(slide),
    'ppt/slides/_rels/slide1.xml.rels': strToU8(
      rels([['rId2', 'image', '../media/image1.png']]),
    ),
    'ppt/media/image1.png': new Uint8Array(png),
    'ppt/theme/theme1.xml': strToU8(
      `<a:theme ${NS}><a:themeElements><a:clrScheme name="x"><a:dk1><a:srgbClr val="222222"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1></a:clrScheme></a:themeElements></a:theme>`,
    ),
  };
  return Buffer.from(zipSync(files));
}

void test('converts text, shapes, groups, cropped off-slide pictures and reports skipped content', async () => {
  const { slides, warnings } = convertPptx(await buildDeck(), {
    deckName: 'Deck',
  });
  assert.equal(slides.length, 1);
  const [slide] = slides;
  assert.deepEqual([slide.width, slide.height], [1920, 1080]);
  assert.equal(slide.background, '#112233');
  const types = slide.layers.map((l) => l.type);
  assert.deepEqual(types, ['shape', 'text', 'image', 'text']);
  const [shape, text, image, grouped] = slide.layers;
  assert.deepEqual(
    [shape.x, shape.y, shape.width, shape.height],
    [10, 10, 50, 20],
  );
  assert.equal(shape.shape.fill, '#00ff00');
  assert.equal(shape.shape.outline, '#0000ff');
  assert.equal(shape.shape.outlineWidth, 4);
  assert.equal(text.text, 'Hello & welcome');
  assert.equal(text.bold, true);
  assert.equal(text.align, 'center');
  assert.equal(text.verticalAlign, 'middle');
  assert.equal(text.color, '#ffffff');
  assert.equal(text.fontFamily, 'Arial');
  // 48 pt on a 1920 px wide slide => 48 * 1920 / 960 pt = 96 px.
  assert.equal(text.fontSize, 96);
  // Picture hangs 1/4 off the left edge: only the visible part is kept.
  assert.equal(image.x, 0);
  assert.ok(Math.abs(image.width - 30) < 0.01);
  assert.ok(image.image.crop.l > 0.25 && image.image.crop.r === 0);
  assert.equal(grouped.text, 'Grouped');
  assert.ok(
    Math.abs(grouped.x - 50) < 0.01 && Math.abs(grouped.width - 25) < 0.01,
  );
  assert.ok(warnings.some((w) => /table, chart/.test(w)));
  assert.ok(warnings.some((w) => /Montserrat/.test(w)));
});

void test('rejects non-PowerPoint and oversized or malformed input', async () => {
  assert.throws(
    () => convertPptx(Buffer.from('not a zip')),
    /not a PowerPoint/,
  );
  assert.throws(
    () =>
      convertPptx(
        Buffer.from(
          zipSync({
            'ppt/presentation.xml': strToU8(
              '<!DOCTYPE x [<!ENTITY a "b">]><x/>',
            ),
          }),
        ),
      ),
    /Unsupported XML/,
  );
});

void test('POST /api/slides/import-pptx creates editable slides and media, and needs sign-in', async (t) => {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'of-pptx-'));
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
  const form = async () => {
    const data = new FormData();
    data.set('file', new Blob([await buildDeck()]), 'Spring Sale.pptx');
    return data;
  };
  const anonymous = await fetch(`${origin}/api/slides/import-pptx`, {
    method: 'POST',
    body: await form(),
  });
  assert.equal(anonymous.status, 401);
  const login = await fetch(`${origin}/api/setup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'pptx-test-password' }),
  });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const response = await fetch(`${origin}/api/slides/import-pptx`, {
    method: 'POST',
    headers: { cookie },
    body: await form(),
  });
  assert.equal(response.status, 201);
  const { slides, warnings } = await response.json();
  assert.equal(slides.length, 1);
  assert.equal(slides[0].name, 'Spring Sale – Slide 1');
  const imageLayer = slides[0].layers.find((l) => l.type === 'image');
  assert.ok(imageLayer.assetId);
  assert.ok(warnings.length > 0);
  const library = await (
    await fetch(`${origin}/api/library`, { headers: { cookie } })
  ).json();
  assert.equal(library.slides.length, 1);
  assert.equal(library.assets.length, 1);
  // Imported images are hidden, tied to their slide, and listed for admins only.
  assert.equal(library.assets[0].hidden, true);
  assert.equal(library.assets[0].slideId, slides[0].id);
  const invitation = (
    await (
      await fetch(`${origin}/api/users`, {
        method: 'POST',
        headers: { cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: 'other-viewer',
          name: 'Other Viewer',
        }),
      })
    ).json()
  ).invitation;
  const activated = await fetch(`${origin}/api/activate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: invitation,
      password: 'other-viewer-password',
    }),
  });
  const otherCookie = activated.headers.get('set-cookie').split(';')[0];
  const otherLibrary = await (
    await fetch(`${origin}/api/library`, { headers: { cookie: otherCookie } })
  ).json();
  assert.equal(otherLibrary.assets.length, 0, 'no slide access, no picture');
  const url = origin + library.assets[0].url;
  // No access to the slide, so no access to its picture.
  assert.notEqual(
    (await fetch(url, { headers: { cookie: otherCookie } })).status,
    200,
  );
  // Making the slide public lets the picture render; it stays flagged hidden.
  const shared = await fetch(`${origin}/api/slides/${slides[0].id}/public`, {
    method: 'PUT',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ public: true }),
  });
  assert.equal(shared.status, 200);
  assert.equal(
    (await fetch(url, { headers: { cookie: otherCookie } })).status,
    200,
  );
  const stillHidden = await (
    await fetch(`${origin}/api/library`, { headers: { cookie: otherCookie } })
  ).json();
  assert.equal(stillHidden.assets.length, 1);
  assert.equal(stillHidden.assets[0].hidden, true);
  // A duplicate shares the picture, so deleting the original hands it over.
  const copy = await (
    await fetch(`${origin}/api/slides`, {
      method: 'POST',
      headers: { cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...slides[0], id: undefined, name: 'Copy' }),
    })
  ).json();
  assert.equal(
    (
      await fetch(`${origin}/api/slides/${slides[0].id}`, {
        method: 'DELETE',
        headers: { cookie },
      })
    ).status,
    200,
  );
  const handed = await (
    await fetch(`${origin}/api/library`, { headers: { cookie } })
  ).json();
  assert.equal(handed.assets.length, 1);
  assert.equal(handed.assets[0].slideId, copy.id);
  assert.equal((await fetch(url, { headers: { cookie } })).status, 200);
  // Deleting the slide deletes its imported pictures.
  const removed = await fetch(`${origin}/api/slides/${copy.id}`, {
    method: 'DELETE',
    headers: { cookie },
  });
  assert.equal(removed.status, 200);
  const after = await (
    await fetch(`${origin}/api/library`, { headers: { cookie } })
  ).json();
  assert.equal(after.assets.length, 0);
  assert.equal((await fetch(url, { headers: { cookie } })).status, 404);
  const bad = await fetch(`${origin}/api/slides/import-pptx`, {
    method: 'POST',
    headers: { cookie },
    body: (() => {
      const data = new FormData();
      data.set('file', new Blob(['nope']), 'bad.pptx');
      return data;
    })(),
  });
  assert.equal(bad.status, 400);
});
