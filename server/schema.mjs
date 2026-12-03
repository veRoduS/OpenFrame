import { dataWidgetSchema } from './data-feeds.mjs';
import { stockSymbols } from './stocks.mjs';
import { z } from 'zod';

const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const id = z.uuid();
export const systemFontFamilies = [
  'Arial',
  'Georgia',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
  'Courier New',
  'Impact',
  'Roboto',
];
export const layerSchema = z
  .object({
    id,
    type: z.enum([
      'text',
      'image',
      'video',
      'clock',
      'counter',
      'weather',
      'shape',
      'stocks',
      'data',
    ]),
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    width: z
      .number()
      .min(1)
      .max(100.000001)
      .transform((value) => Math.min(100, value)),
    height: z
      .number()
      .min(1)
      .max(100.000001)
      .transform((value) => Math.min(100, value)),
    text: z.string().max(4000).default(''),
    starterText: z.literal(true).optional(),
    assetId: id.optional(),
    removedMedia: z.literal(true).optional(),
    fontSize: z.number().min(12).max(400).default(72),
    fontFamily: z.enum(systemFontFamilies).default('Arial'),
    fontId: id.optional(),
    color: color.default('#202923'),
    bold: z.boolean().default(false),
    italic: z.boolean().optional(),
    underline: z.boolean().optional(),
    lineSpacing: z.number().min(0.8).max(3).optional(),
    align: z.enum(['left', 'center', 'right']).default('left'),
    verticalAlign: z.enum(['top', 'middle', 'bottom']).default('top'),
    autoSize: z.boolean().default(false),
    lockAspect: z.boolean().default(true),
    lockMode: z.enum(['full', 'movement']).optional(),
    fit: z.enum(['contain', 'cover']).default('cover'),
    cropX: z.number().min(0).max(100).default(50),
    cropY: z.number().min(0).max(100).default(50),
    cropZoom: z.number().min(1).max(4).default(1),
    data: dataWidgetSchema.optional(),
    stocks: z
      .object({
        name: z.string().trim().max(80).default('Stocks'),
        symbols: stockSymbols,
      })
      .optional(),
    shape: z
      .object({
        kind: z.enum(['rectangle', 'circle']).default('rectangle'),
        fill: color.default('#17613d'),
        fillEnabled: z.boolean().default(true),
        outline: color.default('#202923'),
        outlineWidth: z.number().min(0).max(100).default(4),
        cornerRadius: z.number().min(0).max(1000).default(0),
      })
      .optional(),
    weather: z
      .object({
        name: z.string().trim().max(80).default('Weather'),
        latitude: z.number().min(-90).max(90).nullable(),
        longitude: z.number().min(-180).max(180).nullable(),
        unit: z.enum(['F', 'C']).default('F'),
        mode: z.enum(['current', 'six-hour']).default('current'),
        layout: z
          .enum(['horizontal', 'vertical', 'forecast-card'])
          .default('horizontal'),
        zip: z
          .string()
          .regex(/^\d{5}$/)
          .optional(),
      })
      .optional(),
    clock: z
      .object({
        showSeconds: z.boolean().default(false),
        hour12: z.boolean().default(true),
      })
      .optional(),
    counter: z
      .object({
        direction: z
          .enum(['auto', 'up', 'down'])
          .default('auto')
          .transform(() => 'auto'),
        goalMessage: z.string().max(500).optional(),
        prefix: z.string().max(500).optional(),
        suffix: z.string().max(500).optional(),
        targetAt: z.iso.datetime({ offset: true }),
        unit: z.enum(['seconds', 'minutes', 'hours', 'days']),
        showUnit: z.boolean().default(true),
      })
      .optional(),
  })
  .transform((layer) => ({
    ...layer,
    // If a size lands exactly on the canvas edge, move it inward as needed.
    // This also absorbs small floating-point overshoots from pointer resizing.
    x: Math.min(layer.x, 100 - layer.width),
    y: Math.min(layer.y, 100 - layer.height),
  }))
  .refine(
    (l) => l.x + l.width <= 100.000001 && l.y + l.height <= 100.000001,
    'Layer must fit inside the slide',
  )
  .refine(
    (l) =>
      !['image', 'video'].includes(l.type) || !!l.assetId || l.removedMedia,
    'Choose an image or video',
  )
  .refine(
    (l) => ['image', 'video'].includes(l.type) || l.removedMedia === undefined,
    'Only media layers can be marked as removed media',
  )
  .refine(
    (l) => ['image', 'video'].includes(l.type) || l.assetId === undefined,
    'Only image or video layers can reference media',
  )
  .refine((l) => l.type !== 'counter' || !!l.counter, 'Configure the counter')
  .refine((l) => l.type !== 'weather' || !!l.weather, 'Configure the weather')
  .refine((l) => l.type !== 'shape' || !!l.shape, 'Configure the shape')
  .refine(
    (l) => !l.data || ['data', 'text'].includes(l.type),
    'Only text and data layers support metric bindings',
  )
  .refine(
    (l) => l.type !== 'text' || !l.data || l.data.mode === 'metric',
    'Text variables require a numeric metric',
  )
  .refine((l) => l.type !== 'data' || !!l.data, 'Configure the data widget')
  .refine((l) => l.type !== 'stocks' || !!l.stocks, 'Configure stock symbols');
export const tagsSchema = z
  .array(z.string().trim().min(1).max(40))
  .max(30)
  .transform((tags) => [...new Set(tags.map((tag) => tag.toLowerCase()))]);
export const slideSchema = z.object({
  folderId: id.nullable().default(null),
  tags: tagsSchema.default([]),
  managingGroupId: id.nullable().optional(),
  name: z.string().trim().min(1).max(100),
  width: z.number().int().min(320).max(3840),
  height: z.number().int().min(320).max(3840),
  background: color.default('#ffffff'),
  layers: z
    .array(layerSchema)
    .max(50)
    .refine(
      (layers) =>
        layers.filter((layer) => layer.type === 'video' && !layer.removedMedia)
          .length <= 1,
      'A slide can contain only one video',
    ),
});
export const folderSchema = z.object({
  name: z.string().trim().min(1).max(80),
  parentId: id.nullable().default(null),
});
export const assetPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    folderId: id.nullable().optional(),
    tags: tagsSchema.optional(),
  })
  .strict();
export const assetBatchSchema = z
  .object({
    ids: z
      .array(id)
      .min(1)
      .max(200)
      .transform((ids) => [...new Set(ids)]),
    action: z.enum(['update', 'delete']).default('update'),
    folderId: id.nullable().optional(),
    // Hide from (or return to) the Media library; hidden media stays usable.
    hidden: z.boolean().optional(),
    addTags: tagsSchema.default([]),
    removeTags: tagsSchema.default([]),
  })
  .strict();
export const playlistSchema = z.object({
  folderId: id.nullable().default(null),
  tags: tagsSchema.default([]),
  managingGroupId: id.nullable().optional(),
  fork: z
    .object({
      masterId: id,
      order: z.enum(['master', 'custom']).default('master'),
      speed: z.number().min(0.1).max(10).default(1),
    })
    .nullable()
    .optional(),
  name: z.string().trim().min(1).max(100),
  transition: z
    .object({
      type: z.enum(['cut', 'fade', 'slide-left', 'slide-right']).default('cut'),
      durationMs: z
        .number()
        .int()
        .min(200)
        .max(2000)
        .multipleOf(100)
        .default(500),
    })
    .default({ type: 'cut', durationMs: 500 }),
  items: z
    .array(
      z
        .object({
          id: id.optional(),
          sourceEntryId: id.optional(),
          afterEntryId: id.nullable().optional(),
          durationOverride: z.boolean().optional(),
          skipped: z.boolean().optional(),
          slideId: id,
          duration: z.number().int().min(2).max(3600),
          startsAt: z.iso.datetime({ offset: true }).nullable().optional(),
          scheduleEnabled: z.boolean().optional(),
          expiresAt: z.iso.datetime({ offset: true }).nullable().optional(),
        })
        .refine(
          (item) =>
            item.scheduleEnabled === false ||
            !item.startsAt ||
            !item.expiresAt ||
            Date.parse(item.startsAt) < Date.parse(item.expiresAt),
          'Expiration must be after the start time',
        ),
    )
    .max(200),
});
export const deviceSchema = z.object({
  name: z.string().trim().min(1).max(100),
  playlistId: id.nullable(),
  blank: z.boolean(),
  rotation: z.union([
    z.literal(0),
    z.literal(90),
    z.literal(180),
    z.literal(270),
  ]),
});
