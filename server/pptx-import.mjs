import { inflateRawSync } from 'node:zlib';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

// Converts a .pptx (for example a Canva export) into OpenFrame slide drafts.
// The archive and XML are untrusted: sizes, entry counts and nesting are
// bounded, and nothing is executed or fetched.
const fail = (message) => Object.assign(new Error(message), { status: 400 });
const LIMITS = {
  entries: 3000,
  entryBytes: 40 * 1024 * 1024,
  totalBytes: 250 * 1024 * 1024,
  xmlBytes: 8 * 1024 * 1024,
  slides: 50,
  layers: 50,
  depth: 60,
};
const SYSTEM_FONTS = [
  'Arial',
  'Georgia',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
  'Courier New',
  'Impact',
  'Roboto',
];

export function readZip(buffer) {
  const min = Math.max(0, buffer.length - 65557);
  let eocd = -1;
  for (let i = buffer.length - 22; i >= min; i--)
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  if (eocd < 0) throw fail('This file is not a PowerPoint (.pptx) file');
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  if (count === 0xffff || offset === 0xffffffff)
    throw fail('ZIP64 archives are not supported');
  if (count > LIMITS.entries) throw fail('This file has too many parts');
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (
      offset + 46 > buffer.length ||
      buffer.readUInt32LE(offset) !== 0x02014b50
    )
      throw fail('This PowerPoint file is damaged');
    const method = buffer.readUInt16LE(offset + 10);
    const compressed = buffer.readUInt32LE(offset + 20);
    const size = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const local = buffer.readUInt32LE(offset + 42);
    const name = buffer
      .subarray(offset + 46, offset + 46 + nameLength)
      .toString('utf8');
    offset += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith('/') || name.includes('..') || name.startsWith('/'))
      continue;
    entries.set(name, { method, compressed, size, local });
  }
  let total = 0;
  const cache = new Map();
  return {
    has: (name) => entries.has(name),
    names: () => [...entries.keys()],
    read(name, limit = LIMITS.entryBytes) {
      if (cache.has(name)) return cache.get(name);
      const entry = entries.get(name);
      if (!entry) return null;
      if (entry.size > limit)
        throw fail('A part of this PowerPoint is too large');
      if (
        entry.local + 30 > buffer.length ||
        buffer.readUInt32LE(entry.local) !== 0x04034b50
      )
        throw fail('This PowerPoint file is damaged');
      const start =
        entry.local +
        30 +
        buffer.readUInt16LE(entry.local + 26) +
        buffer.readUInt16LE(entry.local + 28);
      const raw = buffer.subarray(start, start + entry.compressed);
      let data;
      try {
        data =
          entry.method === 0
            ? raw
            : entry.method === 8
              ? inflateRawSync(raw, { maxOutputLength: limit })
              : null;
      } catch {
        throw fail('A part of this PowerPoint is damaged or too large');
      }
      if (!data) throw fail('Unsupported compression in this PowerPoint');
      total += data.length;
      if (total > LIMITS.totalBytes)
        throw fail('This PowerPoint expands to too much data');
      cache.set(name, data);
      return data;
    },
  };
}

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (value) =>
  value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
    if (code[0] === '#') {
      const point =
        code[1].toLowerCase() === 'x'
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '';
    }
    return entities[code.toLowerCase()] ?? match;
  });
const local = (name) => name.slice(name.indexOf(':') + 1);

export function parseXml(text) {
  if (/<!DOCTYPE/i.test(text)) throw fail('Unsupported XML in this file');
  const root = { name: '#root', attrs: {}, children: [], text: '' };
  const stack = [root];
  const token =
    /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let match;
  while ((match = token.exec(text))) {
    const [, cdata, closing, name, rawAttrs, selfClosing, chars] = match;
    const top = stack[stack.length - 1];
    if (cdata !== undefined) top.text += cdata;
    else if (chars !== undefined) top.text += decode(chars);
    else if (name && closing) {
      if (stack.length > 1) stack.pop();
    } else if (name) {
      const attrs = {};
      for (const a of rawAttrs.matchAll(
        /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
      ))
        attrs[local(a[1])] = decode(a[2] ?? a[3]);
      const node = { name: local(name), attrs, children: [], text: '' };
      top.children.push(node);
      if (!selfClosing) {
        if (stack.length > LIMITS.depth) throw fail('XML is nested too deeply');
        stack.push(node);
      }
    }
  }
  return root;
}
const kids = (node, name) =>
  node ? node.children.filter((c) => c.name === name) : [];
const kid = (node, name) => kids(node, name)[0];
const dig = (node, ...names) => {
  let current = node;
  for (const name of names) current = kid(current, name);
  return current;
};

const THEME_ALIAS = {
  tx1: 'dk1',
  bg1: 'lt1',
  tx2: 'dk2',
  bg2: 'lt2',
};
const hex = (value) =>
  /^[0-9a-f]{6}$/i.test(value || '') ? `#${value.toLowerCase()}` : null;
function colorOf(node, theme) {
  if (!node) return null;
  const srgb = kid(node, 'srgbClr');
  if (srgb) return hex(srgb.attrs.val);
  const scheme = kid(node, 'schemeClr');
  if (scheme)
    return theme[THEME_ALIAS[scheme.attrs.val] || scheme.attrs.val] || null;
  const system = kid(node, 'sysClr');
  if (system) return hex(system.attrs.lastClr) || null;
  const preset = kid(node, 'prstClr');
  if (preset) return preset.attrs.val === 'white' ? '#ffffff' : '#000000';
  return null;
}

function mapFont(typeface, customFonts) {
  const name = (typeface || '').trim();
  if (!name || name.startsWith('+')) return { family: 'Arial' };
  const custom = customFonts.find(
    (font) => font.family.toLowerCase() === name.toLowerCase(),
  );
  if (custom) return { family: 'Arial', fontId: custom.id };
  const exact = SYSTEM_FONTS.find(
    (f) => f.toLowerCase() === name.toLowerCase(),
  );
  if (exact) return { family: exact };
  const lower = name.toLowerCase();
  const guess = /mono|courier|consolas|code/.test(lower)
    ? 'Courier New'
    : /impact|bebas|anton|oswald|league gothic/.test(lower)
      ? 'Impact'
      : /georgia|times|serif|garamond|playfair|merriweather|lora|cambria|palatino|book|baskerville|didot/.test(
            lower,
          ) && !/sans/.test(lower)
        ? 'Georgia'
        : /verdana|tahoma|dejavu/.test(lower)
          ? 'Verdana'
          : /trebuchet/.test(lower)
            ? 'Trebuchet MS'
            : /roboto/.test(lower)
              ? 'Roboto'
              : 'Arial';
  return { family: guess, substituted: name };
}

function relsOf(zip, partName) {
  const directory = path.posix.dirname(partName);
  const relName = `${directory}/_rels/${path.posix.basename(partName)}.rels`;
  const bytes = zip.read(relName, LIMITS.xmlBytes);
  const map = new Map();
  if (!bytes) return map;
  for (const rel of kids(parseXml(bytes.toString('utf8')), 'Relationships')[0]
    ?.children || []) {
    const target = rel.attrs.Target || '';
    if (rel.attrs.TargetMode === 'External') continue;
    const resolved = target.startsWith('/')
      ? target.slice(1)
      : path.posix.normalize(path.posix.join(directory, target));
    map.set(rel.attrs.Id, { type: rel.attrs.Type || '', target: resolved });
  }
  return map;
}
const xmlOf = (zip, name) => {
  const bytes = zip.read(name, LIMITS.xmlBytes);
  return bytes ? parseXml(bytes.toString('utf8')) : null;
};

function themeColors(zip) {
  const name = zip.names().find((n) => /^ppt\/theme\/theme\d+\.xml$/.test(n));
  const root = name && xmlOf(zip, name);
  const scheme = dig(root, 'theme', 'themeElements', 'clrScheme');
  const theme = {};
  for (const entry of scheme?.children || [])
    theme[entry.name] =
      hex(kid(entry, 'srgbClr')?.attrs.val) ||
      hex(kid(entry, 'sysClr')?.attrs.lastClr) ||
      null;
  return theme;
}

const num = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const round2 = (value) => Math.round(value * 100) / 100;

function xfrmOf(node) {
  const xfrm = dig(node, 'spPr', 'xfrm') || dig(node, 'grpSpPr', 'xfrm');
  if (!xfrm) return null;
  const off = kid(xfrm, 'off');
  const ext = kid(xfrm, 'ext');
  if (!off || !ext) return null;
  const chOff = kid(xfrm, 'chOff');
  const chExt = kid(xfrm, 'chExt');
  return {
    x: num(off.attrs.x),
    y: num(off.attrs.y),
    cx: num(ext.attrs.cx),
    cy: num(ext.attrs.cy),
    rot: num(xfrm.attrs.rot),
    flipH: xfrm.attrs.flipH === '1' || xfrm.attrs.flipH === 'true',
    flipV: xfrm.attrs.flipV === '1' || xfrm.attrs.flipV === 'true',
    child:
      chOff && chExt
        ? {
            x: num(chOff.attrs.x),
            y: num(chOff.attrs.y),
            cx: num(chExt.attrs.cx),
            cy: num(chExt.attrs.cy),
          }
        : null,
  };
}

function placeholderBox(node, layout) {
  const ph =
    dig(node, 'nvSpPr', 'nvPr', 'ph') || dig(node, 'nvPicPr', 'nvPr', 'ph');
  if (!ph || !layout) return null;
  for (const candidate of dig(layout, 'sldLayout', 'cSld', 'spTree')
    ?.children || []) {
    const lp = dig(candidate, 'nvSpPr', 'nvPr', 'ph');
    if (
      lp &&
      (ph.attrs.idx !== undefined
        ? lp.attrs.idx === ph.attrs.idx
        : lp.attrs.type === ph.attrs.type)
    ) {
      const box = xfrmOf(candidate);
      if (box) return box;
    }
  }
  return null;
}

export function convertPptx(
  buffer,
  { deckName = 'Imported slides', customFonts = [] } = {},
) {
  const zip = readZip(buffer);
  const presentation = xmlOf(zip, 'ppt/presentation.xml');
  const root = kid(presentation, 'presentation');
  if (!root) throw fail('This file is not a PowerPoint presentation');
  const size = kid(root, 'sldSz');
  const slideCx = num(size?.attrs.cx);
  const slideCy = num(size?.attrs.cy);
  if (slideCx <= 0 || slideCy <= 0) throw fail('The slide size is missing');
  // Long side becomes 1920 px (shorter side at least 320), matching 1080p.
  const scale = 1920 / Math.max(slideCx, slideCy);
  const width = clamp(Math.round(slideCx * scale), 320, 3840);
  const height = clamp(Math.round(slideCy * scale), 320, 3840);
  const pxPerEmu = width / slideCx;
  const theme = themeColors(zip);
  const presentationRels = relsOf(zip, 'ppt/presentation.xml');
  const slideParts = kids(kid(root, 'sldIdLst'), 'sldId')
    .map((slide) => presentationRels.get(slide.attrs.id)?.target)
    .filter((part) => part && zip.has(part));
  if (!slideParts.length) throw fail('This presentation has no slides');
  const warnings = [];
  const warn = (message) => {
    if (!warnings.includes(message) && warnings.length < 60)
      warnings.push(message);
  };
  if (slideParts.length > LIMITS.slides)
    warn(`Only the first ${LIMITS.slides} slides were imported.`);
  const substituted = new Set();
  const slides = [];
  for (const [index, part] of slideParts.slice(0, LIMITS.slides).entries()) {
    const number = index + 1;
    const note = (message) => warn(`Slide ${number}: ${message}`);
    const slideXml = xmlOf(zip, part);
    const slideRoot = kid(slideXml, 'sld');
    const rels = relsOf(zip, part);
    const layoutPart = [...rels.values()].find((r) =>
      r.type.endsWith('/slideLayout'),
    )?.target;
    const layoutRoot = layoutPart && xmlOf(zip, layoutPart);
    const masterPart =
      layoutPart &&
      [...relsOf(zip, layoutPart).values()].find((r) =>
        r.type.endsWith('/slideMaster'),
      )?.target;
    const masterRoot = masterPart && xmlOf(zip, masterPart);
    const layers = [];
    const media = (relationships, id) => {
      const target = relationships.get(id)?.target;
      if (!target || !zip.has(target)) return null;
      try {
        return { part: target, bytes: zip.read(target) };
      } catch {
        note('an oversized image was skipped.');
        return null;
      }
    };
    const add = (layer) => {
      if (layers.length >= LIMITS.layers) {
        note('some items were left out (50 item limit).');
        return;
      }
      layers.push(layer);
    };
    // Visible rectangle in percent, or null when fully off the slide.
    const place = (box) => {
      const left = Math.max(0, box.x);
      const top = Math.max(0, box.y);
      const right = Math.min(slideCx, box.x + box.cx);
      const bottom = Math.min(slideCy, box.y + box.cy);
      if (right - left <= 0 || bottom - top <= 0) return null;
      const w = ((right - left) / slideCx) * 100;
      const h = ((bottom - top) / slideCy) * 100;
      if (w < 0.5 || h < 0.5) return null;
      return {
        visible: { left, top, right, bottom },
        x: round2(clamp((left / slideCx) * 100, 0, 100 - w)),
        y: round2(clamp((top / slideCy) * 100, 0, 100 - h)),
        width: round2(Math.max(1, w)),
        height: round2(Math.max(1, h)),
      };
    };
    const imageLayer = (blip, srcRect, box, relationships, flip) => {
      const found = blip && media(relationships, blip.attrs.embed);
      if (!found) return;
      const where = place(box);
      if (!where) return;
      const c = {
        l: Math.max(0, num(srcRect?.attrs.l) / 100000),
        t: Math.max(0, num(srcRect?.attrs.t) / 100000),
        r: Math.max(0, num(srcRect?.attrs.r) / 100000),
        b: Math.max(0, num(srcRect?.attrs.b) / 100000),
      };
      const w0 = Math.max(0.01, 1 - c.l - c.r);
      const h0 = Math.max(0.01, 1 - c.t - c.b);
      const v = where.visible;
      const crop = {
        l: c.l + ((v.left - box.x) / box.cx) * w0,
        r: c.r + ((box.x + box.cx - v.right) / box.cx) * w0,
        t: c.t + ((v.top - box.y) / box.cy) * h0,
        b: c.b + ((box.y + box.cy - v.bottom) / box.cy) * h0,
      };
      add({
        type: 'image',
        x: where.x,
        y: where.y,
        width: where.width,
        height: where.height,
        image: { part: found.part, bytes: found.bytes, crop, ...flip },
      });
    };
    let background = '#ffffff';
    let backgroundImage = null;
    for (const [rootNode, relationships, tag] of [
      [slideXml, rels, 'sld'],
      [
        layoutRoot,
        layoutPart ? relsOf(zip, layoutPart) : new Map(),
        'sldLayout',
      ],
      [
        masterRoot,
        masterPart ? relsOf(zip, masterPart) : new Map(),
        'sldMaster',
      ],
    ]) {
      const bgPr = dig(rootNode, tag, 'cSld', 'bg', 'bgPr');
      if (!bgPr) continue;
      const solid = colorOf(kid(bgPr, 'solidFill'), theme);
      const blip = dig(bgPr, 'blipFill', 'blip');
      if (solid) background = solid;
      if (blip) {
        const found = media(relationships, blip.attrs.embed);
        if (found) backgroundImage = found;
      }
      if (solid || blip) break;
    }
    if (backgroundImage)
      add({
        type: 'image',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        image: {
          part: backgroundImage.part,
          bytes: backgroundImage.bytes,
          crop: { l: 0, t: 0, r: 0, b: 0 },
        },
      });

    const walk = (nodes, matrix, depth) => {
      if (depth > 12) return;
      for (const node of nodes) {
        if (node.name === 'grpSp') {
          const xf = xfrmOf(node);
          if (!xf?.child || !xf.child.cx || !xf.child.cy) continue;
          if (xf.rot) note('rotated groups are shown unrotated.');
          const sx = xf.cx / xf.child.cx;
          const sy = xf.cy / xf.child.cy;
          walk(
            node.children,
            {
              sx: matrix.sx * sx,
              sy: matrix.sy * sy,
              ox: matrix.ox + matrix.sx * (xf.x - xf.child.x * sx),
              oy: matrix.oy + matrix.sy * (xf.y - xf.child.y * sy),
            },
            depth + 1,
          );
          continue;
        }
        if (node.name === 'graphicFrame') {
          note('a table, chart or embedded object was skipped.');
          continue;
        }
        if (node.name !== 'sp' && node.name !== 'pic') continue;
        const xf = xfrmOf(node) || placeholderBox(node, layoutRoot);
        if (!xf) continue;
        const box = {
          x: matrix.ox + xf.x * matrix.sx,
          y: matrix.oy + xf.y * matrix.sy,
          cx: xf.cx * matrix.sx,
          cy: xf.cy * matrix.sy,
        };
        if (box.cx <= 0 || box.cy <= 0) continue;
        if (xf.rot) note('rotated items are shown unrotated.');
        if (node.name === 'pic') {
          imageLayer(
            dig(node, 'blipFill', 'blip'),
            dig(node, 'blipFill', 'srcRect'),
            box,
            rels,
            { flipH: xf.flipH, flipV: xf.flipV },
          );
          continue;
        }
        const spPr = kid(node, 'spPr');
        const geometry = dig(spPr, 'prstGeom');
        const custom = kid(spPr, 'custGeom');
        const blip = dig(spPr, 'blipFill', 'blip');
        if (blip) {
          imageLayer(blip, dig(spPr, 'blipFill', 'srcRect'), box, rels, {
            flipH: xf.flipH,
            flipV: xf.flipV,
          });
        } else {
          const fill = colorOf(kid(spPr, 'solidFill'), theme);
          const line = kid(spPr, 'ln');
          const outline =
            line && !kid(line, 'noFill')
              ? colorOf(kid(line, 'solidFill'), theme)
              : null;
          if (kid(spPr, 'gradFill')) note('a gradient fill was skipped.');
          const where = place(box);
          if (where && (fill || outline)) {
            if (custom) note('a custom-shaped item was shown as a rectangle.');
            const prst = geometry?.attrs.prst;
            const ellipse = prst === 'ellipse';
            if (prst && !['rect', 'roundRect', 'ellipse'].includes(prst))
              note(`a "${prst}" shape was shown as a rectangle.`);
            const adj = num(
              kid(kid(geometry, 'avLst'), 'gd')?.attrs.fmla?.replace(
                'val ',
                '',
              ),
              16667,
            );
            add({
              type: 'shape',
              ...Object.fromEntries(
                ['x', 'y', 'width', 'height'].map((k) => [k, where[k]]),
              ),
              shape: {
                kind: ellipse ? 'circle' : 'rectangle',
                fill: fill || '#ffffff',
                fillEnabled: !!fill,
                outline: outline || '#000000',
                outlineWidth: outline
                  ? clamp(round2(num(line?.attrs.w, 12700) * pxPerEmu), 0, 100)
                  : 0,
                cornerRadius:
                  prst === 'roundRect'
                    ? clamp(
                        round2(
                          Math.min(box.cx, box.cy) *
                            pxPerEmu *
                            (clamp(adj, 0, 50000) / 100000),
                        ),
                        0,
                        1000,
                      )
                    : 0,
              },
            });
          }
        }
        const body = kid(node, 'txBody');
        if (!body) continue;
        const text = readText(body, theme, customFonts, pxPerEmu, substituted);
        if (!text) continue;
        const where = place(box);
        if (!where) continue;
        if (text.mixed)
          note('mixed text formatting was simplified to one style per box.');
        add({
          type: 'text',
          x: where.x,
          y: where.y,
          width: where.width,
          height: where.height,
          ...text.layer,
        });
      }
    };
    const tree = dig(slideRoot, 'cSld', 'spTree');
    if (tree) walk(tree.children, { sx: 1, sy: 1, ox: 0, oy: 0 }, 0);
    slides.push({
      name: `${deckName} – Slide ${number}`.slice(0, 100),
      width,
      height,
      background,
      layers: layers.map((layer) => ({ id: randomUUID(), ...layer })),
    });
  }
  if (substituted.size)
    warn(
      `Fonts replaced with the closest available: ${[...substituted].slice(0, 12).join(', ')}. Upload matching fonts under Settings, then re-import to keep them.`,
    );
  return { slides, warnings };
}

function readText(body, theme, customFonts, pxPerEmu, substituted) {
  const paragraphs = kids(body, 'p');
  const lines = [];
  let style = null;
  let mixed = false;
  let align = null;
  let spacing = null;
  const bodyPr = kid(body, 'bodyPr');
  const fontScale =
    num(dig(bodyPr, 'normAutofit')?.attrs.fontScale, 100000) / 100000;
  for (const paragraph of paragraphs) {
    const pPr = kid(paragraph, 'pPr');
    let line = '';
    let hasText = false;
    for (const child of paragraph.children) {
      if (child.name === 'br') line += '\n';
      else if (child.name === 'r' || child.name === 'fld') {
        const raw = kid(child, 't')?.text ?? '';
        if (!raw) continue;
        const rPr = kid(child, 'rPr');
        const next = {
          size: num(rPr?.attrs.sz, 1800),
          bold: rPr?.attrs.b === '1' || rPr?.attrs.b === 'true',
          italic: rPr?.attrs.i === '1' || rPr?.attrs.i === 'true',
          underline: !!rPr?.attrs.u && rPr.attrs.u !== 'none',
          color:
            colorOf(kid(rPr, 'solidFill'), theme) || theme.dk1 || '#000000',
          typeface: kid(rPr, 'latin')?.attrs.typeface || '',
        };
        if (raw.trim()) {
          if (!style) style = next;
          else if (JSON.stringify(style) !== JSON.stringify(next)) mixed = true;
          hasText = true;
        }
        line += rPr?.attrs.cap === 'all' ? raw.toUpperCase() : raw;
      }
    }
    if (hasText) {
      if (align === null) align = pPr?.attrs.algn || 'l';
      if (spacing === null) {
        const pct = num(dig(pPr, 'lnSpc', 'spcPct')?.attrs.val, 0);
        spacing = pct ? pct / 100000 : undefined;
      }
      if (kid(pPr, 'buChar') || kid(pPr, 'buAutoNum')) line = `• ${line}`;
    }
    lines.push(line);
  }
  if (!style) return null;
  while (lines.length && !lines.at(-1).trim()) lines.pop();
  const pxPerPoint = pxPerEmu * 12700;
  const font = mapFont(style.typeface, customFonts);
  if (font.substituted) substituted.add(font.substituted);
  return {
    mixed,
    layer: {
      text: lines.join('\n').slice(0, 4000),
      fontSize: clamp(
        Math.round((style.size / 100) * fontScale * pxPerPoint),
        12,
        400,
      ),
      fontFamily: font.family,
      ...(font.fontId ? { fontId: font.fontId } : {}),
      color: style.color,
      bold: style.bold,
      ...(style.italic ? { italic: true } : {}),
      ...(style.underline ? { underline: true } : {}),
      ...(spacing ? { lineSpacing: clamp(round2(spacing), 0.8, 3) } : {}),
      align: align === 'ctr' ? 'center' : align === 'r' ? 'right' : 'left',
      verticalAlign:
        bodyPr?.attrs.anchor === 'ctr'
          ? 'middle'
          : bodyPr?.attrs.anchor === 'b'
            ? 'bottom'
            : 'top',
    },
  };
}
