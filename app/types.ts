import { v4 as uuid } from 'uuid';

export type DataCardConfig = {
  style: 'plain' | 'split';
  header: 'blue' | 'navy';
  badge: 'spark' | 'delta' | 'none';
  deltaText: string;
  deltaField: string;
  deltaUnit: string;
  prefix: string;
  subtitle: string;
  footer: string;
  footerRight: string;
  rows: 'table' | 'bars';
  rowDeltaField: string;
  maxRows: number;
  rowOffset: number;
  showRowRange: boolean;
  scaleMax: number;
  showStats: boolean;
  valueAlign: 'auto' | 'left' | 'center' | 'right';
  titleScale: number;
  valueScale: number;
  detailScale: number;
  paddingX: number;
  paddingY: number;
  thresholdMode: 'off' | 'higher' | 'lower';
  thresholdGoal: number;
  thresholdWarning: number;
  thresholdUseTarget: boolean;
};

export type Layer = {
  id: string;
  type:
    | 'text'
    | 'image'
    | 'video'
    | 'clock'
    | 'counter'
    | 'weather'
    | 'shape'
    | 'stocks'
    | 'data';
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  starterText?: true;
  assetId?: string;
  removedMedia?: boolean;
  fontSize: number;
  fontFamily?: string;
  fontId?: string;
  color: string;
  bold: boolean;
  italic?: boolean;
  underline?: boolean;
  lineSpacing?: number;
  align: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  autoSize?: boolean;
  lockAspect?: boolean;
  lockMode?: 'full' | 'movement';
  fit: 'cover' | 'contain';
  cropX?: number;
  cropY?: number;
  cropZoom?: number;
  clock?: { showSeconds?: boolean; hour12?: boolean };
  data?: {
    mode: 'metric' | 'progress' | 'line' | 'bar';
    feedId: string | null;
    siteBinding?: { applicationId: string; sourceKey: string };
    field: string;
    title: string;
    unit: string;
    decimals: number;
    target: number;
    targetField: string;
    orientation: 'horizontal' | 'vertical';
    accent: string;
    track: string;
    showUpdated: boolean;
    staleAfterMinutes: number;
    card?: DataCardConfig;
  };
  stocks?: { name: string; symbols: string[] };
  shape?: {
    kind: 'rectangle' | 'circle';
    fill: string;
    fillEnabled?: boolean;
    outline: string;
    outlineWidth: number;
    cornerRadius: number;
  };
  weather?: {
    name: string;
    latitude: number | null;
    longitude: number | null;
    unit: 'F' | 'C';
    mode?: 'current' | 'six-hour';
    layout?: 'horizontal' | 'vertical' | 'forecast-card';
    zip?: string;
  };
  counter?: {
    direction: 'auto' | 'up' | 'down';
    prefix?: string;
    suffix?: string;
    goalMessage?: string;
    targetAt: string;
    unit: 'seconds' | 'minutes' | 'hours' | 'days';
    showUnit: boolean;
  };
};
export type AccessTag = {
  type: 'group' | 'user';
  id: string;
  name: string;
  username?: string;
};
export type LibraryOrganization = {
  readOnly?: boolean;
  canShare?: boolean;
  managingGroupId?: string | null;
  folderId?: string | null;
  tags?: string[];
};
export type LibraryFolder = {
  pathOnly?: boolean;
  id: string;
  name: string;
  parentId: string | null;
  readOnly?: boolean;
  managingGroupId?: string | null;
};
export type Slide = LibraryOrganization & {
  isPublic?: boolean;
  canShare?: boolean;
  accessTags?: AccessTag[];
  groupIds?: string[];
  id: string;
  name: string;
  width: number;
  height: number;
  background: string;
  /** 4K slide: same layout, with 4K media copies sent to 4K screens. */
  uhd?: boolean;
  layers: Layer[];
  updatedAt?: string;
};
export type Playlist = LibraryOrganization & {
  fork?: { masterId: string; order: 'master' | 'custom'; speed: number } | null;
  forkSyncError?: string;
  accessTags?: AccessTag[];
  groupIds?: string[];
  id: string;
  name: string;
  transition?: {
    type: 'cut' | 'fade' | 'slide-left' | 'slide-right';
    durationMs: number;
  };
  items: {
    id?: string;
    sourceEntryId?: string;
    afterEntryId?: string | null;
    durationOverride?: boolean;
    skipped?: boolean;
    masterDuration?: number;
    slideId: string;
    duration: number;
    startsAt?: string | null;
    scheduleEnabled?: boolean;
    expiresAt?: string | null;
  }[];
  publishedAt?: string | null;
  publicationState?: 'draft' | 'published' | 'changes';
  publishedRevision?: string | null;
  publishedSlideIds?: string[];
  updatedAt?: string;
};
export function playlistDuration(playlist: Playlist) {
  const items = playlist.items.filter((item) => !item.skipped);
  const animation =
    items.length > 1 &&
    playlist.transition &&
    playlist.transition.type !== 'cut'
      ? (items.length * playlist.transition.durationMs) / 1000
      : 0;
  return (
    Math.round(
      (items.reduce(
        (sum, item) =>
          sum +
          Math.max(
            2,
            Math.min(
              3600,
              Math.round(item.duration / (playlist.fork?.speed || 1)),
            ),
          ),
        0,
      ) +
        animation) *
        10,
    ) / 10
  );
}
export type Asset = {
  canShare?: boolean;
  // Imported slide images: usable in slides but kept out of the Media list.
  hidden?: boolean;
  slideId?: string;
  accessTags?: AccessTag[];
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
  bytes: number;
  tags: string[];
  folderId: string | null;
  createdAt: string | null;
  readOnly?: boolean;
  kind?: 'image' | 'video';
  mime?: string;
  durationMs?: number;
  fps?: number;
  profile?: 'economy' | 'quality' | 'uhd';
  /** A 4K copy, kept when the upload was larger than 1080p. */
  uhd?: {
    filename: string;
    url: string;
    bytes: number;
    sha256: string;
    width: number;
    height: number;
  };
  poster?: {
    filename: string;
    url: string;
    bytes: number;
    sha256: string;
    width: number;
    height: number;
  };
};
export type MediaFolder = {
  readOnly?: boolean;
  accessTags?: AccessTag[];
  id: string;
  name: string;
  parentId?: string | null;
};
export type Site = {
  canApprove?: boolean;
  accessGroupId?: string | null;
  id: string;
  siteNumber: string;
  name: string;
  archivedAt: string | null;
};
export type Device = {
  canShare?: boolean;
  canApprove?: boolean;
  siteRevision?: number;
  siteTransfer?: {
    id: string;
    fromSiteId: string;
    toSiteId: string;
    requestedAt: string;
    clearedAt: string | null;
  };
  siteId?: string | null;
  requestedSiteNumber?: string | null;
  accessTags?: AccessTag[];
  groupIds?: string[];
  id: string;
  name: string;
  code: string;
  approved: boolean;
  playlistId: string | null;
  blank: boolean;
  rotation: 0 | 90 | 180 | 270;
  lastSeen: string | null;
  status: {
    revision?: string;
    error?: string | null;
    version?: string;
    recovery?: string | null;
    playback?: {
      phase: string;
      slideId?: string | null;
      preparationMs?: number;
      missedDeadlines?: number;
      error?: string | null;
    } | null;
  } | null;
  command?: { type: string } | null;
};
export type DataFeed = {
  applicationName?: string | null;
  siteNumber?: string | null;
  siteId?: string | null;
  id: string;
  applicationId?: string;
  sourceKey?: string;
  name: string;
  fields: { key: string; type: 'number' | 'series' | 'categories' }[];
  readOnly?: boolean;
  managingGroupId?: string | null;
  accessTags?: AccessTag[];
  updatedAt: string | null;
};
export type Library = {
  sites?: Site[];
  dataFeeds?: DataFeed[];
  groups?: {
    id: string;
    name: string;
    parentId?: string | null;
    directMember?: boolean;
  }[];
  slideFolders?: LibraryFolder[];
  playlistFolders?: LibraryFolder[];
  slides: Slide[];
  playlists: Playlist[];
  assets: Asset[];
  folders: MediaFolder[];
  devices: Device[];
};
export async function api<T = unknown>(
  url: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const options: RequestInit = {
    method,
    headers:
      body instanceof FormData
        ? undefined
        : { 'Content-Type': 'application/json' },
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  };
  const response = await fetch(url, options);
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}
export function newLayer(type: Layer['type'], assetId?: string): Layer {
  return {
    id: uuid(),
    type,
    x: 10,
    y: 10,
    width: type === 'image' || type === 'video' ? 40 : 75,
    height: type === 'image' || type === 'video' ? 60 : 25,
    text: type === 'text' ? 'Your message here' : '',
    assetId,
    fontSize: 96,
    fontFamily: 'Arial',
    color: '#202923',
    bold: false,
    align: 'left',
    verticalAlign: 'top',
    autoSize: false,
    lockAspect: true,
    fit: 'cover',
    cropX: 50,
    cropY: 50,
    cropZoom: 1,
    ...(type === 'data'
      ? {
          width: 50,
          height: 35,
          data: {
            mode: 'metric' as const,
            feedId: null,
            field: '',
            title: 'Metric',
            unit: '',
            decimals: 0,
            target: 100,
            targetField: '',
            orientation: 'horizontal' as const,
            accent: '#17613d',
            track: '#dce5df',
            showUpdated: true,
            staleAfterMinutes: 60,
          },
        }
      : {}),
    ...(type === 'stocks'
      ? {
          width: 25,
          height: 40,
          autoSize: true,
          stocks: { name: 'Stocks', symbols: ['WMT'] },
        }
      : {}),
    ...(type === 'shape'
      ? {
          width: 30,
          height: 30,
          shape: {
            kind: 'rectangle' as const,
            fill: '#17613d',
            fillEnabled: true,
            outline: '#202923',
            outlineWidth: 4,
            cornerRadius: 0,
          },
        }
      : {}),
    ...(type === 'weather'
      ? {
          width: 60,
          height: 40,
          autoSize: true,
          weather: {
            name: 'Weather',
            latitude: null,
            longitude: null,
            unit: 'F' as const,
            mode: 'current' as const,
          },
        }
      : {}),
    ...(type === 'clock'
      ? { clock: { showSeconds: false, hour12: true } }
      : {}),
    ...(type === 'counter'
      ? {
          autoSize: true,
          counter: {
            direction: 'auto' as const,
            prefix: '',
            suffix: '',
            targetAt: new Date(Date.now() + 86400000).toISOString(),
            unit: 'seconds' as const,
            showUnit: true,
          },
        }
      : {}),
  };
}

// Puts a newly inserted layer where it doesn't cover existing layers, so a
// second text box never lands on top of the first. Full-slide layers (a
// background image) don't count. Falls back to a small cascade offset.
export function placeClear(layer: Layer, existing: Layer[]) {
  const others = existing.filter((l) => !(l.width >= 95 && l.height >= 95));
  if (!others.length) return;
  const overlaps = (x: number, y: number) =>
    others.some(
      (l) =>
        x < l.x + l.width &&
        x + layer.width > l.x &&
        y < l.y + l.height &&
        y + layer.height > l.y,
    );
  for (let y = layer.y; y + layer.height <= 100; y += 5)
    for (const x of [layer.x, 100 - layer.width - layer.x])
      if (x >= 0 && !overlaps(x, y)) {
        layer.x = x;
        layer.y = y;
        return;
      }
  const step = Math.min(others.length, 6) * 3;
  layer.x = Math.min(100 - layer.width, layer.x + step);
  layer.y = Math.min(100 - layer.height, layer.y + step);
}
