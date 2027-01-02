import { siteContentIds } from './site-content.mjs';
import { formatAgo, formatCentral } from './central-time';
import { Toaster, completedLabel, toast } from './toast';
import { BulkSlideAccessDialog } from './bulk-slide-access';
import { AuditHistory } from './audit-history';
import { HistoryDialog, type HistoryKind } from './history-dialog';
import { PptxImport } from './pptx-import';
import { HomeFocusSettings } from './home-focus-settings';
import { focusHomeLibrary } from './home-focus';
import { StoreSwitcher } from './store-switcher';
import { SiteTransfer } from './site-transfer';
import { useSiteFilter, clearSiteFilters } from './hooks/use-site-filter';
import { ANDROID_GITHUB_APK } from '../server/android-release-config.mjs';
import { IconButton } from './components/ui/icon-button';
import { SlideTagsDialog } from './slide-metadata';
import { ItemMenu } from './components/ui/item-menu';
import { InsertMenu } from './components/ui/insert-menu';
import { Skeleton } from './components/ui/skeleton';
import { ScheduleCalendar } from './schedule-calendar';
import { HomeOverview } from './home-overview';
import { SiteSettings } from './site-settings';
import { GlobalSearch } from './global-search';
import { slideTemplates, type SlideTemplate } from './slide-templates';
import { ItemMeta, usageLabel } from './item-meta';
import { useMediaUploads, type MediaUploadBatch } from './media-uploads';
import { DataFeeds, DataWidgetOptions, dataModes } from './data-feeds';
import { dataCardSettings } from './data-card-options';
import { Checkbox } from './components/ui/checkbox';
import {
  LibraryOrganizationToolbar,
  matchesOrganization,
  startLibraryDrag,
  type OrganizationFilter,
} from './library-organization';
import { orderedTree, indentedName } from './hierarchy';
import {
  LibraryFilters,
  matchesLibraryFilter,
  clearLibraryFilter,
  type LibraryFilter,
} from './library-filters';
import { StockSettings } from './stock-settings';
import {
  useEffect,
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import './editor.css';
import { version } from '../package.json';
import {
  minimumPasswordLength,
  maximumPasswordLength,
} from '../server/password-policy.mjs';
import { Accounts, PasswordSettings, type Auth, type User } from './accounts';
import { ResourceAccessDialog, type SharedResource } from './resource-access';
import { DeviceRecovery } from './device-recovery';
import './screens.css';
import { WeatherOptions } from './weather-options';
import {
  Monitor,
  Users,
  FileCog,
  LayoutTemplate,
  List,
  Grid2X2,
  Grid3X3,
  ListVideo,
  Images,
  Upload,
  Plus,
  ArrowLeft,
  Play,
  Save,
  Pencil,
  ArrowLeftRight,
  Trash2,
  Copy,
  GitFork,
  Type,
  LayoutGrid,
  Ellipsis,
  Store,
  Search,
  GripVertical,
  ImagePlus,
  Clock,
  Timer,
  CloudSun,
  Crop,
  Undo2,
  Redo2,
  ArrowUp,
  ArrowDown,
  LogOut,
  KeyRound,
  Check,
  RefreshCw,
  Power,
  CheckCircle2,
  Circle,
  Square,
  TrendingUp,
  Settings,
  Database,
  Bold,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  Layers,
  SkipForward,
  History,
  Globe,
  Tags,
  X,
  Archive,
  House,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog';
import {
  Sidebar,
  SidebarProvider,
  SidebarContent,
  SidebarHeader,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import {
  api,
  newLayer,
  placeClear,
  playlistDuration,
  type Asset,
  type Device,
  type Layer,
  type Library,
  type MediaFolder,
  type Playlist,
  type Slide,
} from './types';
import { SlideCanvas } from './canvas';
import { MediaLibrary } from './media-library';
import { StaleContent } from './stale-content';
import { FontSettings } from './font-settings';
import { ScreenSetup } from './screen-setup';
import { resizeLayer } from './geometry.mjs';
import { LayerArrange } from './layer-arrange';
import { useUnsavedNavigation } from '@/hooks/use-unsaved-navigation';
import { localDateTime } from '../player/web/counter.js';
import { playlistItemStatus } from './playlist-status.mjs';
import { v4 as uuid } from 'uuid';
import { connectionState, playbackState } from './device-status';
import {
  WorkspaceNavigationButton,
  workspaceRoutes,
  workspaceView,
} from './workspace-navigation';
import { customFontAlias, systemFonts, type CustomFont } from './font-utils';

function Modal({
  title,
  description,
  open,
  onClose,
  children,
  wide,
  footer,
  className = '',
  destructive = false,
}: {
  title: string;
  description?: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  footer?: ReactNode;
  className?: string;
  destructive?: boolean;
}) {
  if (destructive)
    return (
      <AlertDialog
        open={open}
        onOpenChange={(v) => {
          if (!v) onClose();
        }}
      >
        <AlertDialogContent className="of-modal">
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {description || title}
          </AlertDialogDescription>
          {children}
        </AlertDialogContent>
      </AlertDialog>
    );
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent
        className={`of-modal modal-frame ${wide ? 'wide' : ''} ${className}`}
      >
        <div className="modal-header">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className={description ? undefined : 'sr-only'}>
            {description || title}
          </DialogDescription>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </DialogContent>
    </Dialog>
  );
}
const emptyLibrary: Library = {
  dataFeeds: [],
  slides: [],
  playlists: [],
  assets: [],
  folders: [],
  devices: [],
};
const viewInfo = {
  home: { title: 'Home', icon: House },
  slides: { title: 'Slides', icon: LayoutTemplate },
  playlists: { title: 'Playlists', icon: ListVideo },
  devices: { title: 'Screens', icon: Monitor },
  media: { title: 'Media', icon: Images },
  stale: { title: 'Stale content', icon: Archive },
  accounts: { title: 'Users & Groups', icon: Users },
  password: { title: 'My account', icon: KeyRound },
  settings: { title: 'Settings', icon: Settings },
};
type View = keyof typeof viewInfo;
function readRouteFilter(): LibraryFilter {
  const params = new URLSearchParams(location.search);
  return {
    query: params.get('q') || '',
    group: params.get('group') || '',
    status: params.get('status') || '',
  };
}
function readRouteOrganization(): OrganizationFilter {
  const params = new URLSearchParams(location.search);
  return {
    folder: params.get('folder') || 'all',
    tag: params.get('tag') || '',
  };
}

export default function App() {
  const [auth, setAuth] = useState<Auth | null>(null);
  const [activation, setActivation] = useState(() =>
    new URLSearchParams(location.hash.slice(1)).get('activate'),
  );
  const [fullLibrary, setLibrary] = useState<Library>(emptyLibrary);
  const [adminMode, setAdminMode] = useState(true);
  const eligibleHome =
    auth?.user?.role === 'admin' && auth.user.username !== 'admin'
      ? auth.user.home
      : null;
  const homeSite = eligibleHome?.siteId
    ? fullLibrary.sites?.find(
        (site) =>
          site.id === eligibleHome.siteId &&
          !site.archivedAt &&
          site.accessGroupId &&
          fullLibrary.groups?.some((group) => group.id === site.accessGroupId),
      )
    : null;
  const home = useMemo(
    () =>
      eligibleHome &&
      (eligibleHome.siteId
        ? homeSite
        : fullLibrary.groups?.some(
            (group) => group.id === eligibleHome.groupId,
          ))
        ? {
            ...eligibleHome,
            groupId: homeSite?.accessGroupId || eligibleHome.groupId,
            label: homeSite
              ? `${homeSite.siteNumber} · ${homeSite.name}`
              : fullLibrary.groups?.find(
                  (group) => group.id === eligibleHome.groupId,
                )?.name || eligibleHome.label,
          }
        : null,
    [eligibleHome, homeSite, fullLibrary.groups],
  );
  const userStores = useMemo(
    () => (auth?.user?.role === 'user' ? auth.user.stores || [] : []),
    [auth?.user],
  );
  const [storeId, setStoreId] = useState('');
  const storeUserId = auth?.user?.id;
  // A regular user's saved home store wins at sign-in; otherwise the last
  // store chosen in this browser.
  const homeStoreId =
    auth?.user?.role === 'user' ? auth.user.home?.siteId || '' : '';
  useEffect(() => {
    let saved = homeStoreId;
    if (!saved)
      try {
        saved = localStorage.getItem(`openframe.store.${storeUserId}`) || '';
      } catch {
        /* Storage is optional. */
      }
    setStoreId(userStores.some((store) => store.siteId === saved) ? saved : '');
  }, [storeUserId, userStores, homeStoreId]);
  const selectedStore =
    userStores.length > 1
      ? userStores.find((store) => store.siteId === storeId) || null
      : null;
  const focusedHome = useMemo(
    () =>
      selectedStore ? { ...selectedStore } : home && !adminMode ? home : null,
    [selectedStore, home, adminMode],
  );
  const adminControls = auth?.user?.role === 'admin' && !focusedHome;
  const library = useMemo(
    () =>
      focusedHome ? focusHomeLibrary(fullLibrary, focusedHome) : fullLibrary,
    [fullLibrary, focusedHome],
  );
  const homeUserId = auth?.user?.id;
  useEffect(() => {
    if (!home || !homeUserId) {
      setAdminMode(true);
      return;
    }
    try {
      setAdminMode(
        localStorage.getItem(`openframe.admin-mode.${homeUserId}`) === 'admin',
      );
    } catch {
      setAdminMode(false);
    }
  }, [homeUserId, home]);
  const [fonts, setFonts] = useState<CustomFont[]>([]);
  const loadedFontUrls = useRef(new Map<string, string>());
  const [view, setView] = useState<View>(workspaceView);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mediaKey, setMediaKey] = useState(0);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const [libraryState, setLibraryState] = useState<
    'loading' | 'ready' | 'failed'
  >('loading');
  const [libraryError, setLibraryError] = useState('');
  const [slideLayout, setSlideLayout] = useState<
    'list' | 'small' | 'medium' | 'large'
  >(() => {
    try {
      const saved = localStorage.getItem('openframe.slides.layout');
      if (
        saved === 'list' ||
        saved === 'small' ||
        saved === 'medium' ||
        saved === 'large'
      )
        return saved;
    } catch {
      /* Storage can be unavailable in private browser sessions. */
    }
    return 'medium';
  });
  const [slideSort, setSlideSort] = useState<'name' | 'oldest' | 'newest'>(
    () => {
      try {
        const saved = localStorage.getItem('openframe.slides.sort');
        if (saved === 'name' || saved === 'oldest' || saved === 'newest')
          return saved;
      } catch {
        /* Sorting still works without browser storage. */
      }
      return 'name';
    },
  );
  const [screenGrouping, setScreenGrouping] = useState(() => {
    try {
      return localStorage.getItem('openframe.screens.group') === 'site';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(
        'openframe.screens.group',
        screenGrouping ? 'site' : 'none',
      );
    } catch {
      /* Storage is optional. */
    }
  }, [screenGrouping]);
  const [screenLayout, setScreenLayout] = useState<'list' | 'grid'>(() => {
    try {
      return localStorage.getItem('openframe.screens.layout') === 'grid'
        ? 'grid'
        : 'list';
    } catch {
      return 'list';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('openframe.screens.layout', screenLayout);
    } catch {
      /* Storage is optional. */
    }
  }, [screenLayout]);
  const [taggedSlide, setTaggedSlide] = useState<Slide | null>(null);
  const [taggedPlaylist, setTaggedPlaylist] = useState<Playlist | null>(null);
  const [historyView, setHistoryView] = useState<{
    kind: HistoryKind;
    item: { id: string; name: string } | null;
  } | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem('openframe.slides.sort', slideSort);
    } catch {
      /* Sorting still works without browser storage. */
    }
  }, [slideSort]);
  useEffect(() => {
    try {
      localStorage.setItem('openframe.slides.layout', slideLayout);
    } catch {
      /* View selection still works without browser storage. */
    }
  }, [slideLayout]);
  useEffect(() => {
    if (
      auth?.authenticated &&
      !adminControls &&
      (view === 'accounts' || view === 'settings' || view === 'stale')
    )
      setView('slides');
  }, [auth, view, adminControls]);
  const [filters, setFilters] = useState<
    Record<'slides' | 'playlists' | 'devices', LibraryFilter>
  >(() => ({
    slides: { ...clearLibraryFilter },
    playlists: { ...clearLibraryFilter },
    devices: { ...clearLibraryFilter },
    ...(['slides', 'playlists', 'devices'].includes(workspaceView())
      ? {
          [workspaceView()]: readRouteFilter(),
        }
      : {}),
  }));
  const [organizationFilters, setOrganizationFilters] = useState<
    Record<'slides' | 'playlists', OrganizationFilter>
  >(() => ({
    slides: { folder: 'all', tag: '' },
    playlists: { folder: 'all', tag: '' },
    ...(['slides', 'playlists'].includes(workspaceView())
      ? {
          [workspaceView()]: readRouteOrganization(),
        }
      : {}),
  }));
  const [playlistSort, setPlaylistSort] = useState('name');
  const [bulkAccessIds, setBulkAccessIds] = useState<string[] | null>(null);
  const [selectedItems, setSelectedItems] = useState<
    Record<'slides' | 'playlists', string[]>
  >({ slides: [], playlists: [] });
  const [forkMaster, setForkMaster] = useState<Playlist | null>(null);
  const selectItem = (
    kind: 'slides' | 'playlists',
    id: string,
    checked: boolean,
  ) =>
    setSelectedItems((current) => ({
      ...current,
      [kind]: checked
        ? [...new Set([...current[kind], id])]
        : current[kind].filter((value) => value !== id),
    }));
  const [error, setError] = useState('');
  const setNotice = (message: string) => toast(message);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Slide | null>(null);
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [preview, setPreview] = useState<{
    id: string;
    version: 'draft' | 'published';
  } | null>(null);
  const [confirm, setConfirm] = useState<{
    title: string;
    action: () => Promise<void>;
    description?: string;
    actionLabel?: string;
    dependencies?: Playlist[];
  } | null>(null);
  const [pairCode, setPairCode] = useState('');
  const [pairSiteId, setPairSiteId] = useState('');
  const [previewSiteId, setPreviewSiteId] = useSiteFilter(
    'preview',
    auth?.authenticated ? auth.user?.id : undefined,
    libraryState === 'ready' ? library.sites : undefined,
  );
  const [screenSite, setScreenSite] = useSiteFilter(
    'screens',
    auth?.authenticated ? auth.user?.id : undefined,
    libraryState === 'ready' ? library.sites : undefined,
  );
  const [slidesSite, setSlidesSite] = useSiteFilter(
    'slides',
    auth?.authenticated ? auth.user?.id : undefined,
    libraryState === 'ready' ? library.sites : undefined,
  );
  const [playlistsSite, setPlaylistsSite] = useSiteFilter(
    'playlists',
    auth?.authenticated ? auth.user?.id : undefined,
    libraryState === 'ready' ? library.sites : undefined,
  );
  const [mediaSite, setMediaSite] = useSiteFilter(
    'media',
    auth?.authenticated ? auth.user?.id : undefined,
    libraryState === 'ready' ? library.sites : undefined,
  );
  const slideSiteIds = useMemo(
    () => siteContentIds(library, slidesSite).slides,
    [library, slidesSite],
  );
  const playlistSiteIds = useMemo(
    () => siteContentIds(library, playlistsSite).playlists,
    [library, playlistsSite],
  );
  const mediaSiteIds = useMemo(
    () => siteContentIds(library, mediaSite).assets,
    [library, mediaSite],
  );
  const [transferDevice, setTransferDevice] = useState<Device | null>(null);
  const [pairOpen, setPairOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [addScreenOpen, setAddScreenOpen] = useState(false);
  const [screenPlatform, setScreenPlatform] = useState('');
  const [accessResource, setAccessResource] = useState<SharedResource | null>(
    null,
  );
  const refresh = async () => {
    try {
      setLibrary(await api<Library>('/api/library'));
      setLibraryState('ready');
      setLibraryError('');
    } catch (error) {
      setLibraryError((error as Error).message);
      setLibraryState((previous) =>
        previous === 'ready' ? 'ready' : 'failed',
      );
      throw error;
    }
  };
  const routeFor = useCallback(
    (key: View) => {
      if (key === 'media') {
        try {
          const saved = sessionStorage.getItem('openframe.media.route');
          if (saved?.startsWith('/dashboard/media?')) return saved;
        } catch {
          /* Storage is optional. */
        }
      }
      const params = new URLSearchParams();
      if (key === 'slides' || key === 'playlists' || key === 'devices') {
        const filter = filters[key];
        if (filter.query) params.set('q', filter.query);
        if (filter.group) params.set('group', filter.group);
        if (filter.status) params.set('status', filter.status);
        if (key !== 'devices') {
          if (organizationFilters[key].folder !== 'all')
            params.set('folder', organizationFilters[key].folder);
          if (organizationFilters[key].tag)
            params.set('tag', organizationFilters[key].tag);
        }
      }
      return workspaceRoutes[key] + (params.size ? `?${params}` : '');
    },
    [filters, organizationFilters],
  );
  function navigateView(key: View) {
    if (key !== view) history.pushState(null, '', routeFor(key));
    setView(key);
  }
  useEffect(() => {
    function onPop() {
      if (history.state?.openframeEditor) return;
      const key = workspaceView();
      setView(key);
      if (key === 'slides' || key === 'playlists' || key === 'devices')
        setFilters((current) => ({ ...current, [key]: readRouteFilter() }));
      if (key === 'slides' || key === 'playlists')
        setOrganizationFilters((current) => ({
          ...current,
          [key]: readRouteOrganization(),
        }));
    }
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    if (!auth?.authenticated || editing || playlist || preview) return;
    // Media owns its folder/search parameters and persists them independently.
    if (view !== 'media')
      history.replaceState(history.state, '', routeFor(view));
  }, [auth, view, routeFor, editing, playlist, preview]);
  const refreshFonts = async () => {
    const next = await api<CustomFont[]>('/api/fonts');
    setFonts((current) =>
      current.length === next.length &&
      current.every((font, index) => {
        const other = next[index];
        return (
          font.id === other.id &&
          font.family === other.family &&
          font.format === other.format &&
          font.bytes === other.bytes &&
          font.url === other.url
        );
      })
        ? current
        : next,
    );
  };
  const run = (action: () => Promise<void>, message = '') => {
    void (async () => {
      setError('');
      setBusy(true);
      try {
        await action();
        if (message) setNotice(message);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    })();
  };
  useEffect(() => {
    api<Auth>('/api/auth')
      .then((next) => {
        if (!new URLSearchParams(location.hash.slice(1)).has('activate'))
          history.replaceState(
            history.state,
            '',
            next.authenticated
              ? location.pathname.startsWith('/dashboard')
                ? location.pathname + location.search
                : '/dashboard'
              : '/login',
          );
        setAuth(next);
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (auth?.authenticated) refresh().catch((e) => setError(e.message));
  }, [auth]);
  useEffect(() => {
    if (auth?.authenticated) refreshFonts().catch((e) => setError(e.message));
  }, [auth]);
  useEffect(() => {
    let cancelled = false;
    const wanted = new Map(
      fonts.map((font) => [customFontAlias(font.id), font]),
    );
    for (const face of document.fonts) {
      if (!face.family.startsWith('OpenFrameFont_')) continue;
      const font = wanted.get(face.family);
      const loadedUrl = loadedFontUrls.current.get(face.family);
      if (!font || (loadedUrl && loadedUrl !== font.url)) {
        document.fonts.delete(face);
        loadedFontUrls.current.delete(face.family);
      } else if (!loadedUrl) {
        // Preserve a face installed before this effect (for example after HMR).
        loadedFontUrls.current.set(face.family, font.url);
      }
    }
    for (const font of fonts) {
      const alias = customFontAlias(font.id);
      if (loadedFontUrls.current.get(alias) === font.url) continue;
      void new FontFace(alias, `url("${font.url}")`)
        .load()
        .then((face) => {
          if (
            cancelled ||
            !fonts.some(
              (current) =>
                customFontAlias(current.id) === alias &&
                current.url === font.url,
            )
          )
            return;
          document.fonts.add(face);
          loadedFontUrls.current.set(alias, font.url);
        })
        .catch(() => {
          if (
            !cancelled &&
            fonts.some(
              (current) =>
                customFontAlias(current.id) === alias &&
                current.url === font.url,
            )
          )
            setError(`Could not load the ${font.family} font file.`);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [fonts]);
  useEffect(() => {
    if (!auth?.authenticated || view !== 'devices') return;
    const t = setInterval(
      () => refresh().catch((e) => setError(e.message)),
      10000,
    );
    return () => clearInterval(t);
  }, [auth, view]);
  const {
    uploadBatch: upload,
    uploading,
    uploadNotice,
  } = useMediaUploads(auth?.authenticated ? auth.user?.id : null, refresh);
  function createFromTemplate(template: SlideTemplate) {
    setEditing({
      id: '',
      updatedAt: new Date().toISOString(),
      ...(focusedHome ? { managingGroupId: focusedHome.groupId } : {}),
      ...template.build(),
    } as Slide);
  }
  async function createSlide() {
    const slide: Slide = {
      id: '',
      updatedAt: new Date().toISOString(),
      name: 'Untitled slide',
      ...(focusedHome ? { managingGroupId: focusedHome.groupId } : {}),
      width: 1920,
      height: 1080,
      background: '#ffffff',
      layers: [
        {
          ...newLayer('text'),
          y: 32,
          height: 36,
          text: 'Something worth\nsharing.',
          starterText: true,
          fontSize: 144,
          bold: true,
        },
      ],
    };
    setEditing(slide);
  }
  async function savePlaylist(p: Playlist) {
    const saved = await api<Playlist>(
      p.id ? `/api/playlists/${p.id}` : '/api/playlists',
      p.id ? 'PUT' : 'POST',
      !p.id && p.managingGroupId === undefined && focusedHome
        ? { ...p, managingGroupId: focusedHome.groupId }
        : p,
    );
    await refresh();
    return saved;
  }
  async function approve() {
    const d = library.devices.find(
      (d) => d.code === pairCode.trim().toUpperCase(),
    );
    if (!d)
      throw new Error(
        'No screen with that code. Check the player is connected to this server.',
      );
    await api(`/api/devices/${d.id}/approve`, 'POST', {
      code: pairCode,
      siteId: pairSiteId || null,
    });
    await refresh();
    setPairOpen(false);
    setPairCode('');
  }
  const groups = library.groups || [];
  const pairingScreen = library.devices.find(
    (device) => device.code === pairCode.trim().toUpperCase(),
  );
  const pairingSites = (library.sites || []).filter(
    (site) =>
      !site.archivedAt &&
      (adminControls ||
        (site.canApprove &&
          (!pairingScreen ||
            site.siteNumber === pairingScreen.requestedSiteNumber))),
  );
  const screenStatus = connectionState;
  const liveSlides = new Set(
    library.playlists
      .filter(
        (p) =>
          p.publishedAt &&
          library.devices.some(
            (d) =>
              d.playlistId === p.id &&
              screenStatus(d) === 'online' &&
              !d.blank &&
              !d.status?.error &&
              !d.status?.playback?.error,
          ),
      )
      .flatMap((p) => p.publishedSlideIds || []),
  );
  const visibleSlides = library.slides
    .filter((item) => slideSiteIds.has(item.id))
    .filter(
      (item) =>
        matchesLibraryFilter(
          item,
          filters.slides,
          groups,
          liveSlides.has(item.id) ? 'live' : 'not-live',
          true,
        ) &&
        matchesOrganization(
          item,
          organizationFilters.slides,
          library.slideFolders || [],
        ),
    )
    .sort((a, b) => {
      const byName = a.name.localeCompare(b.name, undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      if (slideSort === 'name') return byName;
      const byTime =
        (Date.parse(a.updatedAt || '') || 0) -
        (Date.parse(b.updatedAt || '') || 0);
      return (slideSort === 'oldest' ? byTime : -byTime) || byName;
    });
  const visiblePlaylists = library.playlists
    .filter((item) => playlistSiteIds.has(item.id))
    .filter(
      (item) =>
        matchesLibraryFilter(
          item,
          filters.playlists,
          groups,
          item.publicationState || (item.publishedAt ? 'published' : 'draft'),
          true,
        ) &&
        matchesOrganization(
          item,
          organizationFilters.playlists,
          library.playlistFolders || [],
        ),
    );
  const sortedPlaylists = [...visiblePlaylists].sort((a, b) =>
    playlistSort === 'name'
      ? a.name.localeCompare(b.name, undefined, { numeric: true })
      : ((Date.parse(a.updatedAt || '') || 0) -
          (Date.parse(b.updatedAt || '') || 0)) *
        (playlistSort === 'newest' ? -1 : 1),
  );
  const siteDevices = library.devices.filter(
    (item) =>
      !screenSite ||
      (screenSite === 'unassigned'
        ? !item.siteId
        : (item.siteId ||
            (library.sites || []).find(
              (site) => site.siteNumber === item.requestedSiteNumber,
            )?.id) === screenSite),
  );
  // Counts ignore the status filter so each card keeps its number while
  // another status is selected.
  const screenCounts: Record<string, number> = {
    online: 0,
    offline: 0,
    pending: 0,
  };
  for (const item of siteDevices)
    if (
      matchesLibraryFilter(
        item,
        { ...filters.devices, status: '' },
        groups,
        screenStatus(item),
      )
    )
      screenCounts[screenStatus(item)] =
        (screenCounts[screenStatus(item)] || 0) + 1;
  // Screens waiting for approval come first: they need someone to act.
  const visibleDevices = siteDevices
    .filter((item) =>
      matchesLibraryFilter(item, filters.devices, groups, screenStatus(item)),
    )
    .sort(
      (a, b) =>
        Number(!!a.approved) - Number(!!b.approved) ||
        a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: 'base',
        }) ||
        a.id.localeCompare(b.id),
    );
  const filterBar = (
    key: 'slides' | 'playlists' | 'devices',
    shown: number,
    statuses: { value: string; label: string }[],
    tools?: ReactNode,
  ) =>
    // An empty library has nothing to filter, so the empty state stands alone.
    !library[key].length ? null : (
      <LibraryFilters
        filter={filters[key]}
        onChange={(filter) =>
          setFilters((current) => ({ ...current, [key]: filter }))
        }
        additionalActive={
          key !== 'devices'
            ? Number(!!organizationFilters[key].tag) +
              Number(organizationFilters[key].folder !== 'all')
            : 0
        }
        onReset={() => {
          if (key !== 'devices')
            setOrganizationFilters((current) => ({
              ...current,
              [key]: { ...current[key], tag: '', folder: 'all' },
            }));
        }}
        groups={groups}
        sites={library.sites || []}
        siteValue={
          key === 'slides'
            ? slidesSite
            : key === 'playlists'
              ? playlistsSite
              : screenSite
        }
        onSiteChange={
          key === 'slides'
            ? setSlidesSite
            : key === 'playlists'
              ? setPlaylistsSite
              : setScreenSite
        }
        statuses={statuses}
        shown={shown}
        total={library[key]?.length || 0}
        noun={viewInfo[key].title}
        additionalFilters={
          key !== 'devices' ? (
            <label>
              Tags
              <select
                aria-label={`Filter ${key} by tag`}
                value={organizationFilters[key].tag}
                onChange={(e) =>
                  setOrganizationFilters((current) => ({
                    ...current,
                    [key]: { ...current[key], tag: e.target.value },
                  }))
                }
              >
                <option value="">All tags</option>
                {[...new Set(library[key].flatMap((item) => item.tags || []))]
                  .sort()
                  .map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
              </select>
            </label>
          ) : undefined
        }
      >
        {tools}
      </LibraryFilters>
    );
  const organizationBar = (
    kind: 'slides' | 'playlists',
    children: ReactNode,
  ) => (
    <LibraryOrganizationToolbar
      kind={kind}
      showTagFilter={false}
      items={library[kind]}
      folders={
        kind === 'slides'
          ? library.slideFolders || []
          : library.playlistFolders || []
      }
      groups={groups}
      isAdmin={adminControls}
      filter={organizationFilters[kind]}
      onFilter={(filter) =>
        setOrganizationFilters((current) => ({ ...current, [kind]: filter }))
      }
      onBulkAccess={kind === 'slides' ? setBulkAccessIds : undefined}
      visibleIds={(kind === 'slides' ? visibleSlides : sortedPlaylists).map(
        (item) => item.id,
      )}
      onBulkDelete={(ids) => {
        const noun =
          kind === 'slides'
            ? ids.length === 1
              ? 'slide'
              : 'slides'
            : ids.length === 1
              ? 'playlist'
              : 'playlists';
        setConfirm({
          title: `Delete ${ids.length} ${noun}?`,
          description:
            kind === 'slides'
              ? 'The selected slides will be permanently removed and taken out of every playlist that uses them.'
              : 'The selected playlists will be permanently removed. A playlist that is still assigned to a screen cannot be deleted until that screen gets another playlist.',
          dependencies:
            kind === 'slides'
              ? library.playlists.filter((p) =>
                  p.items.some((item) => ids.includes(item.slideId)),
                )
              : undefined,
          actionLabel: `Delete ${ids.length} ${noun}`,
          action: async () => {
            for (const id of ids) await api(`/api/${kind}/${id}`, 'DELETE');
            setSelectedItems((current) => ({ ...current, [kind]: [] }));
            await refresh();
          },
        });
      }}
      selected={selectedItems[kind]}
      onSelect={(ids) =>
        setSelectedItems((current) => ({ ...current, [kind]: ids }))
      }
      refresh={refresh}
      onAccess={(folder) =>
        setAccessResource({
          kind: kind === 'slides' ? 'slide-folder' : 'playlist-folder',
          id: folder.id,
          name: folder.name,
        })
      }
    >
      {children}
    </LibraryOrganizationToolbar>
  );
  const renderDevice = (d: Device) => (
    <DeviceRow
      key={d.id}
      device={d}
      sites={library.sites || []}
      onTransfer={() => setTransferDevice(d)}
      onSiteAssign={(siteId) =>
        run(async () => {
          await api(`/api/devices/${d.id}/site`, 'POST', { siteId });
          await refresh();
        }, 'Site assigned. Waiting for the player to sync.')
      }
      canManage={adminControls}
      onHistory={() =>
        setHistoryView({
          kind: 'device',
          item: { id: d.id, name: d.name },
        })
      }
      canApprove={!!d.canApprove}
      playlists={library.playlists}
      busy={busy}
      onRename={async (name) => {
        await api(`/api/devices/${d.id}`, 'PUT', {
          name,
          playlistId: d.playlistId,
          blank: d.blank,
          rotation: d.rotation,
        });
        await refresh();
        setNotice('Screen renamed');
      }}
      onSave={(patch) =>
        run(async () => {
          await api(`/api/devices/${d.id}`, 'PUT', patch);
          await refresh();
        }, 'Screen settings saved. Waiting for the player to sync.')
      }
      onApprove={() => {
        setPairCode(d.code);
        setPairSiteId(
          (library.sites || []).find(
            (site) =>
              site.siteNumber === d.requestedSiteNumber && !site.archivedAt,
          )?.id || '',
        );
        setPairOpen(true);
      }}
      onManageAccess={() =>
        setAccessResource({
          kind: 'device',
          id: d.id,
          name: d.name,
        })
      }
      onCommand={(type) => {
        const action = async () => {
          await api(`/api/devices/${d.id}/command`, 'POST', { type });
          await refresh();
        };
        if (type === 'reboot')
          setConfirm({
            title: `Restart "${d.name}"?`,
            description:
              'Playback will be interrupted while the player restarts and reconnects. The command runs when the screen next connects.',
            actionLabel: 'Restart screen',
            action,
          });
        else run(action, 'Refresh queued');
      }}
      onDelete={() =>
        setConfirm({
          title: `Revoke "${d.name}"?`,
          description:
            'The screen loses server access and must be paired again. An offline player may continue showing its cached content until it reconnects.',
          actionLabel: 'Revoke screen',
          action: async () => {
            await api(`/api/devices/${d.id}`, 'DELETE');
            await refresh();
          },
        })
      }
    />
  );
  // Screens grouped by their site, unassigned last.
  const screenGroups = (() => {
    const groups = new Map<
      string,
      { key: string; label: string; devices: Device[]; offline: number }
    >();
    for (const d of visibleDevices) {
      const site = (library.sites || []).find((item) => item.id === d.siteId);
      const key = site?.id || 'unassigned';
      const entry = groups.get(key) || {
        key,
        label: site ? `${site.siteNumber} · ${site.name}` : 'No site',
        devices: [],
        offline: 0,
      };
      entry.devices.push(d);
      if (connectionState(d) === 'offline') entry.offline += 1;
      groups.set(key, entry);
    }
    return [...groups.values()].sort((a, b) =>
      a.key === 'unassigned'
        ? 1
        : b.key === 'unassigned'
          ? -1
          : a.label.localeCompare(b.label, undefined, { numeric: true }),
    );
  })();
  return (
    <TooltipProvider delay={300}>
      {!auth ? (
        <div className="auth-screen">
          <Monitor size={36} />
          <h1>OpenFrame</h1>
          <p>{error || 'Connecting to your server...'}</p>
          {error && <button onClick={() => location.reload()}>Retry</button>}
        </div>
      ) : !auth.authenticated || activation ? (
        <div className="auth-screen">
          <a
            className="auth-brand"
            href="/"
            style={{ color: 'inherit', textDecoration: 'none' }}
          >
            <Monitor />
            <span>OpenFrame</span>
          </a>
          <form
            className="auth-form"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const password = form.get('password');
              run(async () => {
                if (activation && password !== form.get('confirm'))
                  throw new Error('Passwords do not match');
                await api(
                  activation
                    ? '/api/activate'
                    : auth.setup
                      ? '/api/setup'
                      : '/api/login',
                  'POST',
                  {
                    password,
                    username: form.get('username'),
                    token: activation,
                  },
                );
                const signedIn = await api<Auth>('/api/auth');
                setLibrary(emptyLibrary);
                setLibraryState('loading');
                setEditing(null);
                setPlaylist(null);
                setPreview(null);
                setActivation(null);
                // Sign-in lands on Home, the overview of the network.
                history.replaceState(null, '', '/dashboard/home');
                setView('home');
                setAuth(signedIn);
              });
            }}
          >
            <span className="eyebrow">YOUR LOCAL SIGNAGE SERVER</span>
            <h1>
              {activation
                ? 'Set your password.'
                : auth.setup
                  ? 'Make room for\na better display.'
                  : 'Welcome back.'}
            </h1>
            <p>
              {activation
                ? 'Choose a password for your account.'
                : auth.setup
                  ? 'Create your administrator password.'
                  : 'Sign in to OpenFrame.'}
            </p>
            {!activation && (
              <label>
                Username
                <input
                  name="username"
                  autoComplete="username"
                  defaultValue={auth.setup ? 'admin' : ''}
                  required
                />
              </label>
            )}
            <label>
              Password
              <input
                name="password"
                type="password"
                minLength={
                  auth.setup || activation ? minimumPasswordLength : undefined
                }
                maxLength={maximumPasswordLength}
                required
                autoComplete={
                  auth.setup || activation ? 'new-password' : 'current-password'
                }
                placeholder={
                  auth.setup || activation
                    ? `At least ${minimumPasswordLength} characters`
                    : undefined
                }
              />
            </label>
            {activation && (
              <label>
                Confirm password
                <input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={minimumPasswordLength}
                  maxLength={maximumPasswordLength}
                />
              </label>
            )}
            {error && (
              <div role="alert" className="inline-error">
                {error}
              </div>
            )}
            <button className="primary" disabled={busy}>
              {activation
                ? 'Set password & sign in'
                : auth.setup
                  ? 'Create administrator'
                  : 'Sign in'}{' '}
              <ArrowLeft className="rotate-180" size={18} />
            </button>
          </form>
          <span className="auth-foot">
            Open source. On your network. Under your control.
          </span>
        </div>
      ) : (
        <SidebarProvider
          className="app-shell"
          style={{ '--sidebar-width': '210px' } as React.CSSProperties}
        >
          <Sidebar className="navigation">
            <SidebarHeader>
              <div className="brand">
                <span className="brand-mark">
                  <Monitor size={20} />
                </span>
                OpenFrame
              </div>
            </SidebarHeader>
            <SidebarContent>
              <button
                type="button"
                className="sidebar-search"
                onClick={() => setSearchOpen(true)}
              >
                <Search size={16} aria-hidden="true" />
                <span>Search</span>
                <kbd aria-hidden="true">
                  {/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl '}K
                </kbd>
              </button>
              <GlobalSearch
                library={library}
                open={searchOpen}
                onOpenChange={setSearchOpen}
                onChoose={(hit) => {
                  if (hit.kind === 'slide') {
                    const found = library.slides.find((s) => s.id === hit.id);
                    if (found) setEditing(found);
                  } else if (hit.kind === 'playlist') {
                    const found = library.playlists.find(
                      (p) => p.id === hit.id,
                    );
                    if (found) setPlaylist(found);
                  } else if (hit.kind === 'screen') {
                    setFilters((current) => ({
                      ...current,
                      devices: { ...clearLibraryFilter, query: hit.name },
                    }));
                    history.pushState(
                      null,
                      '',
                      `/dashboard/screens?${new URLSearchParams({ q: hit.name })}`,
                    );
                    setView('devices');
                  } else {
                    try {
                      sessionStorage.setItem(
                        'openframe.media.route',
                        `/dashboard/media?${new URLSearchParams({ q: hit.name })}`,
                      );
                    } catch {
                      /* Storage is optional. */
                    }
                    history.pushState(
                      null,
                      '',
                      `/dashboard/media?${new URLSearchParams({ q: hit.name })}`,
                    );
                    setView('media');
                    // Remount so the library reads the new search.
                    setMediaKey((value) => value + 1);
                  }
                }}
              />
              <div className="nav-caption">WORKSPACE</div>
              <SidebarMenu>
                {(Object.entries(viewInfo) as [View, typeof viewInfo.slides][])
                  .filter(([key]) =>
                    // My account opens from your name at the bottom.
                    key === 'password'
                      ? false
                      : !['accounts', 'settings', 'stale'].includes(key) ||
                        adminControls,
                  )
                  .map(([key, item]) => (
                    <SidebarMenuItem key={key}>
                      <WorkspaceNavigationButton
                        active={view === key}
                        onNavigate={() => navigateView(key)}
                      >
                        <item.icon size={18} />
                        <span>{item.title}</span>
                        <span className="nav-count">
                          {key === 'home' ||
                          key === 'accounts' ||
                          key === 'settings' ||
                          key === 'stale' ||
                          key === 'password'
                            ? ''
                            : key === 'media'
                              ? library.assets.filter((a) => !a.hidden).length
                              : library[key]?.length || 0}
                        </span>
                      </WorkspaceNavigationButton>
                    </SidebarMenuItem>
                  ))}
              </SidebarMenu>
            </SidebarContent>
            <SidebarFooter>
              <div className="nav-bottom">
                <button
                  type="button"
                  className="account-button"
                  aria-label={`My account: ${auth.user?.name || auth.user?.username}`}
                  aria-current={view === 'password' ? 'page' : undefined}
                  onClick={() => navigateView('password')}
                >
                  <strong
                    className="logged-in-user"
                    title={auth.user?.username}
                  >
                    {auth.user?.name || auth.user?.username}
                  </strong>
                  <span className="sidebar-version">
                    My account · OpenFrame <small>{version}</small>
                  </span>
                </button>
                <IconButton
                  label="Sign out"
                  onClick={() =>
                    run(async () => {
                      await api('/api/logout', 'POST');
                      try {
                        clearSiteFilters(auth.user?.id);
                        sessionStorage.removeItem('openframe.media.route');
                      } catch {
                        /* Storage is optional. */
                      }
                      setLibrary(emptyLibrary);
                      setLibraryState('loading');
                      setView('slides');
                      history.replaceState(null, '', '/login');
                      setAuth({ setup: false, authenticated: false });
                    })
                  }
                >
                  <LogOut size={17} />
                </IconButton>
              </div>
              <StoreSwitcher
                stores={userStores}
                homeId={homeStoreId}
                onSetHome={(siteId) =>
                  run(
                    async () => {
                      const result = await api<{ home: User['home'] }>(
                        '/api/account/home',
                        'PATCH',
                        { siteId: siteId || null },
                      );
                      setAuth((current) =>
                        current?.user
                          ? {
                              ...current,
                              user: { ...current.user, home: result.home },
                            }
                          : current,
                      );
                    },
                    siteId ? 'Home store saved' : 'Home store cleared',
                  )
                }
                value={selectedStore?.siteId || ''}
                onChange={(next) => {
                  setStoreId(next);
                  try {
                    localStorage.setItem(
                      `openframe.store.${auth.user!.id}`,
                      next,
                    );
                  } catch {
                    /* Storage is optional. */
                  }
                  setFilters({
                    slides: { ...clearLibraryFilter },
                    playlists: { ...clearLibraryFilter },
                    devices: { ...clearLibraryFilter },
                  });
                  setScreenSite('');
                }}
              />
              {auth.user && (
                <HomeFocusSettings
                  user={{ ...auth.user, home }}
                  library={fullLibrary}
                  adminMode={adminMode}
                  onMode={(next) => {
                    setAdminMode(next);
                    try {
                      localStorage.setItem(
                        `openframe.admin-mode.${auth.user!.id}`,
                        next ? 'admin' : 'home',
                      );
                    } catch {
                      /* Storage is optional. */
                    }
                    setFilters({
                      slides: { ...clearLibraryFilter },
                      playlists: { ...clearLibraryFilter },
                      devices: { ...clearLibraryFilter },
                    });
                    setScreenSite('');
                  }}
                  onSaved={(next) => {
                    setAuth((current) =>
                      current?.user
                        ? { ...current, user: { ...current.user, home: next } }
                        : current,
                    );
                    setAdminMode(!next);
                    try {
                      localStorage.setItem(
                        `openframe.admin-mode.${auth.user!.id}`,
                        next ? 'home' : 'admin',
                      );
                    } catch {
                      /* Storage is optional. */
                    }
                    setFilters({
                      slides: { ...clearLibraryFilter },
                      playlists: { ...clearLibraryFilter },
                      devices: { ...clearLibraryFilter },
                    });
                    setScreenSite('');
                  }}
                />
              )}
            </SidebarFooter>
          </Sidebar>
          <main className="main-workspace">
            <header className="topbar">
              <div className="breadcrumb">
                <SidebarTrigger />
                <strong>{viewInfo[view].title}</strong>
              </div>
            </header>
            <div className="page-content">
              <div
                className={`page-heading ${view === 'devices' ? 'screens-heading' : ''}`}
              >
                <div>
                  <span className="eyebrow">
                    {view === 'home'
                      ? 'OVERVIEW'
                      : view === 'slides'
                        ? 'CREATE & COMPOSE'
                        : view === 'playlists'
                          ? 'ORDER & PUBLISH'
                          : view === 'devices'
                            ? 'YOUR DISPLAY NETWORK'
                            : view === 'accounts'
                              ? 'PEOPLE & ACCESS'
                              : view === 'settings'
                                ? 'WORKSPACE CONFIGURATION'
                                : view === 'stale'
                                  ? 'HOUSEKEEPING'
                                  : view === 'password'
                                    ? 'MY ACCOUNT'
                                    : 'MEDIA LIBRARY'}
                  </span>
                  <h1>{viewInfo[view].title}</h1>
                </div>
                <div className="heading-actions">
                  {view === 'slides' && adminControls && (
                    <button
                      onClick={() =>
                        setHistoryView({ kind: 'slide', item: null })
                      }
                    >
                      <History size={18} />
                      History
                    </button>
                  )}
                  {view === 'playlists' && adminControls && (
                    <button
                      onClick={() =>
                        setHistoryView({ kind: 'playlist', item: null })
                      }
                    >
                      <History size={18} />
                      History
                    </button>
                  )}
                  {view === 'slides' && (
                    <PptxImport
                      disabled={busy}
                      managingGroupId={focusedHome?.groupId}
                      onImported={async () => {
                        await refresh();
                      }}
                    />
                  )}
                  {view === 'slides' && (
                    <InsertMenu
                      label="Templates"
                      icon={<LayoutTemplate size={18} />}
                      disabled={busy}
                      items={slideTemplates.map((template) => ({
                        label: template.label,
                        name: `New ${template.label.toLowerCase()} slide`,
                        icon: <LayoutTemplate size={16} />,
                        onSelect: () => createFromTemplate(template),
                      }))}
                    />
                  )}
                  {view === 'slides' && (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() => run(createSlide)}
                    >
                      <Plus size={18} />
                      New slide
                    </button>
                  )}
                  {view === 'media' && (
                    <button
                      className="primary"
                      disabled={uploading || libraryState !== 'ready'}
                      onClick={() =>
                        document
                          .getElementById('workspace-media-upload')
                          ?.click()
                      }
                    >
                      <Upload size={18} />
                      Upload
                    </button>
                  )}
                  {view === 'playlists' && (
                    <button
                      className="primary"
                      onClick={() =>
                        setPlaylist({
                          id: '',
                          name: 'Untitled playlist',
                          ...(focusedHome
                            ? { managingGroupId: focusedHome.groupId }
                            : {}),
                          items: [],
                        })
                      }
                    >
                      <Plus size={18} />
                      New playlist
                    </button>
                  )}
                  {view === 'devices' && adminControls && (
                    <>
                      <InsertMenu
                        label="More"
                        className="header-more"
                        icon={<Ellipsis size={18} />}
                        items={[
                          {
                            label: 'History',
                            name: 'Screens history',
                            icon: <History size={16} />,
                            onSelect: () =>
                              setHistoryView({ kind: 'device', item: null }),
                          },
                          {
                            label: 'Screen setup',
                            name: 'Open screen setup',
                            icon: <FileCog size={16} />,
                            onSelect: () => setSetupOpen(true),
                          },
                        ]}
                      />
                      <button
                        className="header-secondary"
                        onClick={() =>
                          setHistoryView({ kind: 'device', item: null })
                        }
                      >
                        <History size={18} />
                        History
                      </button>
                      <button
                        className="header-secondary"
                        onClick={() => setSetupOpen(true)}
                      >
                        <FileCog size={18} />
                        Screen setup
                      </button>
                      <IconButton
                        label="Refresh screens"
                        onClick={() => run(refresh)}
                      >
                        <RefreshCw size={18} />
                      </IconButton>
                      <button
                        className="primary"
                        onClick={() => {
                          setScreenPlatform('');
                          setAddScreenOpen(true);
                        }}
                      >
                        <Plus size={18} />
                        Add screen
                      </button>
                    </>
                  )}
                  {view === 'devices' && !adminControls && (
                    <>
                      <IconButton
                        label="Refresh screens"
                        onClick={() => run(refresh)}
                      >
                        <RefreshCw size={18} />
                      </IconButton>
                      {(library.sites || []).some(
                        (site) => site.canApprove,
                      ) && (
                        <button
                          className="primary"
                          onClick={() => setPairOpen(true)}
                        >
                          <Plus size={18} />
                          Add screen
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
              {error && (
                <div className="error-banner" role="alert">
                  {error}
                  <button
                    aria-label="Dismiss error"
                    onClick={() => setError('')}
                  >
                    <X size={18} />
                  </button>
                </div>
              )}
              {libraryError && libraryState === 'ready' && (
                <div className="inline-error" role="alert">
                  Could not refresh your workspace. Showing the last loaded
                  content.
                  <button onClick={() => run(refresh)}>Retry</button>
                </div>
              )}
              {libraryState !== 'ready' && (
                <div
                  className="library-load-state"
                  role={libraryState === 'failed' ? 'alert' : 'status'}
                >
                  {libraryState === 'loading' ? (
                    <div
                      className={`library-skeleton ${view === 'playlists' || view === 'devices' || view === 'home' ? 'rows' : 'cards'}`}
                    >
                      <span className="sr-only">Loading your workspace…</span>
                      <Skeleton className="library-skeleton-bar" />
                      <div className="library-skeleton-items">
                        {Array.from({ length: 6 }, (_, index) => (
                          <Skeleton
                            key={index}
                            className="library-skeleton-item"
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <>
                      <h2>Could not load your workspace</h2>
                      <p>{libraryError}</p>
                      <button
                        className="primary"
                        onClick={() => {
                          setLibraryState('loading');
                          run(refresh);
                        }}
                      >
                        Retry
                      </button>
                    </>
                  )}
                </div>
              )}
              {libraryState === 'ready' && (
                <>
                  {view === 'accounts' && adminControls && auth.user && (
                    <Accounts
                      user={auth.user}
                      refresh={refresh}
                      sites={fullLibrary.sites}
                    />
                  )}
                  {view === 'password' && auth.user && (
                    <PasswordSettings user={auth.user} />
                  )}
                  {view === 'home' && (
                    <HomeOverview
                      library={library}
                      canApprove={library.devices.some((d) => d.canApprove)}
                      onNavigate={navigateView}
                      onScreens={(status) => {
                        setFilters((current) => ({
                          ...current,
                          devices: {
                            ...clearLibraryFilter,
                            status: status || '',
                          },
                        }));
                        history.pushState(
                          null,
                          '',
                          `/dashboard/screens${status ? `?status=${status}` : ''}`,
                        );
                        setView('devices');
                      }}
                      onApprove={(d) => {
                        setPairCode(d.code);
                        setPairSiteId(
                          (library.sites || []).find(
                            (site) =>
                              site.siteNumber === d.requestedSiteNumber &&
                              !site.archivedAt,
                          )?.id || '',
                        );
                        setPairOpen(true);
                      }}
                      onOpenPlaylist={setPlaylist}
                      onOpenSlide={setEditing}
                    />
                  )}
                  {view === 'stale' && adminControls && (
                    <StaleContent
                      onOpen={(item) => {
                        if (item.kind === 'slide') {
                          const slide = library.slides.find(
                            (s) => s.id === item.id,
                          );
                          if (slide) setEditing(slide);
                        } else if (item.kind === 'playlist') {
                          const found = library.playlists.find(
                            (p) => p.id === item.id,
                          );
                          if (found) setPlaylist(found);
                        } else {
                          try {
                            sessionStorage.setItem(
                              'openframe.media.route',
                              `/dashboard/media?${new URLSearchParams({ q: item.name })}`,
                            );
                          } catch {
                            /* Storage is optional. */
                          }
                          navigateView('media');
                        }
                      }}
                    />
                  )}
                  {view === 'settings' && adminControls && (
                    <div className="settings-layout">
                      <nav
                        className="settings-nav"
                        aria-label="Settings sections"
                      >
                        {[
                          ['sites', 'Sites'],
                          ['data-feeds', 'Data feeds'],
                          ['stocks', 'Stock quotes'],
                          ['fonts', 'Fonts'],
                          ['audit', 'Audit history'],
                        ].map(([id, label]) => (
                          <a key={id} href={`#settings-${id}`}>
                            {label}
                          </a>
                        ))}
                      </nav>
                      <div className="account-section workspace-settings">
                        <div id="settings-sites" className="settings-panel">
                          <SiteSettings
                            groups={library.groups}
                            onRefresh={refresh}
                          />
                        </div>
                        <div
                          id="settings-data-feeds"
                          className="settings-panel"
                        >
                          <DataFeeds
                            sites={library.sites || []}
                            userId={auth.user?.id}
                            feeds={library.dataFeeds || []}
                            groups={library.groups}
                            isAdmin
                            onRefresh={refresh}
                            onAccess={setAccessResource}
                          />
                        </div>
                        <div id="settings-stocks" className="settings-panel">
                          <StockSettings />
                        </div>
                        <div id="settings-fonts" className="settings-panel">
                          <FontSettings fonts={fonts} refresh={refreshFonts} />
                        </div>
                        <div id="settings-audit" className="settings-panel">
                          <AuditHistory refresh={refresh} />
                        </div>
                      </div>
                    </div>
                  )}
                  {view === 'slides' && (
                    <>
                      {filterBar(
                        'slides',
                        visibleSlides.length,
                        [
                          {
                            value: 'live',
                            label: 'Assigned to connected screen',
                          },
                          {
                            value: 'not-live',
                            label: 'No connected screen assignment',
                          },
                        ],
                        <div className="slide-library-tools">
                          <label className="slide-sort-control">
                            Sort by
                            <select
                              aria-label="Sort slides"
                              value={slideSort}
                              onChange={(event) =>
                                setSlideSort(
                                  event.target.value as typeof slideSort,
                                )
                              }
                            >
                              <option value="name">Name A–Z</option>
                              <option value="newest">Newest first</option>
                              <option value="oldest">Oldest first</option>
                            </select>
                          </label>
                          <fieldset
                            className="slide-view-controls"
                            aria-label="Slide view"
                          >
                            {(
                              [
                                ['list', 'List view', List],
                                ['small', 'Small grid', Grid3X3],
                                ['medium', 'Medium grid', Grid2X2],
                                ['large', 'Large grid', Square],
                              ] as const
                            ).map(([layout, label, Icon]) => (
                              <IconButton
                                key={layout}
                                label={label}
                                active={slideLayout === layout}
                                onClick={() => setSlideLayout(layout)}
                              >
                                <Icon size={18} />
                              </IconButton>
                            ))}
                          </fieldset>
                        </div>,
                      )}
                      {organizationBar(
                        'slides',
                        <>
                          {!!library.slides.length && !visibleSlides.length && (
                            <p className="empty-filter-results">
                              No results match these filters. Try another group
                              or clear the filters.
                            </p>
                          )}
                          {library.slides.length ? (
                            <div
                              className="slide-grid"
                              data-layout={slideLayout}
                            >
                              {visibleSlides.map((slide) => (
                                <article
                                  className={`slide-card${selectedItems.slides.includes(slide.id) ? ' is-selected' : ''}`}
                                  key={slide.id}
                                >
                                  {!slide.readOnly && (
                                    <Checkbox
                                      className="library-item-select"
                                      aria-label={`Select ${slide.name}`}
                                      checked={selectedItems.slides.includes(
                                        slide.id,
                                      )}
                                      onCheckedChange={(checked) =>
                                        selectItem('slides', slide.id, checked)
                                      }
                                    />
                                  )}
                                  {liveSlides.has(slide.id) && (
                                    <Tooltip>
                                      <TooltipTrigger
                                        render={
                                          <button
                                            type="button"
                                            aria-label={`Screen assignments for ${slide.name}`}
                                            className="slide-live-tag"
                                          />
                                        }
                                      >
                                        <span>Assigned</span>
                                      </TooltipTrigger>
                                      <TooltipContent className="live-playlist-tooltip">
                                        <strong>
                                          Assigned to connected screens
                                        </strong>
                                        <ul className="live-playlist-list">
                                          {library.playlists
                                            .filter(
                                              (p) =>
                                                p.publishedAt &&
                                                p.publishedSlideIds?.includes(
                                                  slide.id,
                                                ) &&
                                                library.devices.some(
                                                  (d) =>
                                                    d.playlistId === p.id &&
                                                    screenStatus(d) ===
                                                      'online' &&
                                                    !d.blank &&
                                                    !d.status?.error &&
                                                    !d.status?.playback?.error,
                                                ),
                                            )
                                            .map((p) => (
                                              <li key={p.id}>{p.name}</li>
                                            ))}
                                        </ul>
                                      </TooltipContent>
                                    </Tooltip>
                                  )}
                                  <button
                                    className="thumbnail-button"
                                    draggable={!slide.readOnly}
                                    onDragStart={(event) =>
                                      startLibraryDrag(
                                        event,
                                        'slides',
                                        selectedItems.slides.includes(slide.id)
                                          ? selectedItems.slides.filter((id) =>
                                              library.slides.some(
                                                (s) =>
                                                  s.id === id && !s.readOnly,
                                              ),
                                            )
                                          : [slide.id],
                                      )
                                    }
                                    onClick={() => setEditing(slide)}
                                    aria-label={`${slide.readOnly ? 'View' : 'Edit'} ${slide.name}`}
                                  >
                                    <SlideCanvas
                                      slide={slide}
                                      assets={library.assets}
                                    />
                                  </button>
                                  <div className="slide-card-info">
                                    <button
                                      className="title-button"
                                      onClick={() => setEditing(slide)}
                                    >
                                      <strong title={slide.name}>
                                        {slide.name}
                                      </strong>
                                      <span>
                                        {slide.width} × {slide.height} ·{' '}
                                        {slide.layers.length}{' '}
                                        {slide.layers.length === 1
                                          ? 'layer'
                                          : 'layers'}
                                      </span>
                                    </button>
                                    <ItemMenu
                                      name={slide.name}
                                      actions={[
                                        {
                                          key: 'open',
                                          label: slide.readOnly
                                            ? 'View'
                                            : 'Edit',
                                          icon: <Pencil size={16} />,
                                          onSelect: () => setEditing(slide),
                                        },
                                        {
                                          key: 'duplicate',
                                          label: 'Duplicate',
                                          icon: <Copy size={16} />,
                                          onSelect: () =>
                                            run(async () => {
                                              await api('/api/slides', 'POST', {
                                                ...slide,
                                                managingGroupId:
                                                  focusedHome?.groupId || null,
                                                folderId: null,
                                                name: `${slide.name.slice(0, 90)} copy`,
                                              });
                                              await refresh();
                                            }, 'Slide duplicated'),
                                        },
                                        !slide.readOnly && {
                                          key: 'tags',
                                          label: 'Tags',
                                          icon: <Tags size={16} />,
                                          onSelect: () => setTaggedSlide(slide),
                                        },
                                        !!slide.canShare && {
                                          key: 'public',
                                          label: slide.isPublic
                                            ? 'Make private'
                                            : 'Make public',
                                          icon: <Globe size={16} />,
                                          onSelect: () =>
                                            run(
                                              async () => {
                                                await api(
                                                  `/api/slides/${slide.id}/public`,
                                                  'PUT',
                                                  { public: !slide.isPublic },
                                                );
                                                await refresh();
                                              },
                                              slide.isPublic
                                                ? 'Slide is private again'
                                                : 'Slide is now public',
                                            ),
                                        },
                                        !slide.readOnly &&
                                          slide.canShare !== false && {
                                            key: 'access',
                                            label: 'Manage access',
                                            icon: <Users size={16} />,
                                            onSelect: () =>
                                              setAccessResource({
                                                kind: 'slide',
                                                id: slide.id,
                                                name: slide.name,
                                              }),
                                          },
                                        adminControls && {
                                          key: 'history',
                                          label: 'History',
                                          icon: <History size={16} />,
                                          onSelect: () =>
                                            setHistoryView({
                                              kind: 'slide',
                                              item: {
                                                id: slide.id,
                                                name: slide.name,
                                              },
                                            }),
                                        },
                                        !slide.readOnly && {
                                          key: 'delete',
                                          label: 'Delete',
                                          icon: <Trash2 size={16} />,
                                          destructive: true,
                                          onSelect: () =>
                                            setConfirm({
                                              title: `Delete "${slide.name}"?`,
                                              description:
                                                'The slide will be permanently removed. Download or duplicate anything you want to keep first.',
                                              dependencies:
                                                library.playlists.filter(
                                                  (p) =>
                                                    p.items.some(
                                                      (item) =>
                                                        item.slideId ===
                                                        slide.id,
                                                    ) ||
                                                    p.publishedSlideIds?.includes(
                                                      slide.id,
                                                    ),
                                                ),
                                              actionLabel: 'Delete slide',
                                              action: async () => {
                                                await api(
                                                  `/api/slides/${slide.id}`,
                                                  'DELETE',
                                                );
                                                await refresh();
                                              },
                                            }),
                                        },
                                      ]}
                                    />
                                  </div>
                                  {slide.readOnly && (
                                    <div className="slide-read-only">
                                      View only
                                    </div>
                                  )}
                                  <ItemMeta
                                    name={slide.name}
                                    isPublic={!!slide.isPublic}
                                    tags={slide.tags}
                                    access={slide.accessTags}
                                    onAccess={
                                      !slide.readOnly &&
                                      slide.canShare !== false
                                        ? () =>
                                            setAccessResource({
                                              kind: 'slide',
                                              id: slide.id,
                                              name: slide.name,
                                            })
                                        : undefined
                                    }
                                    usage={usageLabel(
                                      library.playlists.filter((p) =>
                                        p.items.some(
                                          (item) => item.slideId === slide.id,
                                        ),
                                      ).length,
                                      library.devices.filter((d) =>
                                        library.playlists.some(
                                          (p) =>
                                            d.playlistId === p.id &&
                                            p.publishedSlideIds?.includes(
                                              slide.id,
                                            ),
                                        ),
                                      ).length,
                                    )}
                                  />
                                </article>
                              ))}
                            </div>
                          ) : (
                            <div className="empty-state">
                              <LayoutTemplate size={38} strokeWidth={1.4} />
                              <h2>Your first slide starts here.</h2>
                              <button
                                className="primary"
                                onClick={() => run(createSlide)}
                                disabled={busy}
                              >
                                <Plus size={18} />
                                Create your first slide
                              </button>
                            </div>
                          )}
                        </>,
                      )}
                    </>
                  )}
                  {view === 'playlists' && (
                    <>
                      {filterBar(
                        'playlists',
                        visiblePlaylists.length,
                        [
                          { value: 'published', label: 'Published' },
                          { value: 'changes', label: 'Unpublished changes' },
                          { value: 'draft', label: 'Draft' },
                        ],
                        <div className="slide-library-tools">
                          <label className="slide-sort-control">
                            Sort by
                            <select
                              aria-label="Sort playlists"
                              value={playlistSort}
                              onChange={(e) => setPlaylistSort(e.target.value)}
                            >
                              <option value="name">Name A–Z</option>
                              <option value="newest">Newest first</option>
                              <option value="oldest">Oldest first</option>
                            </select>
                          </label>
                        </div>,
                      )}
                      {organizationBar(
                        'playlists',
                        <>
                          {!!library.playlists.length &&
                            !visiblePlaylists.length && (
                              <p className="empty-filter-results">
                                No results match these filters. Try another
                                group or clear the filters.
                              </p>
                            )}
                          {library.playlists.length ? (
                            <div className="playlist-list">
                              {sortedPlaylists.map((p) => (
                                <article
                                  className={`playlist-row${selectedItems.playlists.includes(p.id) ? ' is-selected' : ''}`}
                                  data-library-organized="true"
                                  key={p.id}
                                >
                                  {!p.readOnly && (
                                    <Checkbox
                                      className="library-item-select"
                                      aria-label={`Select ${p.name}`}
                                      checked={selectedItems.playlists.includes(
                                        p.id,
                                      )}
                                      onCheckedChange={(checked) =>
                                        selectItem('playlists', p.id, checked)
                                      }
                                    />
                                  )}
                                  <button
                                    type="button"
                                    className="playlist-thumb"
                                    onClick={() => setPlaylist(p)}
                                    aria-label={`${p.readOnly ? 'View' : 'Edit'} ${p.name}`}
                                  >
                                    {library.slides.find(
                                      (s) => s.id === p.items[0]?.slideId,
                                    ) ? (
                                      <SlideCanvas
                                        slide={library.slides.find(
                                          (s) => s.id === p.items[0].slideId,
                                        )!}
                                        assets={library.assets}
                                      />
                                    ) : (
                                      <ListVideo size={24} />
                                    )}
                                  </button>
                                  <div className="playlist-name-info">
                                    <button
                                      className="title-button"
                                      draggable={!p.readOnly}
                                      onDragStart={(event) =>
                                        startLibraryDrag(
                                          event,
                                          'playlists',
                                          selectedItems.playlists.includes(p.id)
                                            ? selectedItems.playlists.filter(
                                                (id) =>
                                                  library.playlists.some(
                                                    (p) =>
                                                      p.id === id &&
                                                      !p.readOnly,
                                                  ),
                                              )
                                            : [p.id],
                                        )
                                      }
                                      onClick={() => setPlaylist(p)}
                                    >
                                      <strong title={p.name}>{p.name}</strong>
                                      <span>
                                        {
                                          p.items.filter(
                                            (item) => !item.skipped,
                                          ).length
                                        }{' '}
                                        slides{' '}
                                        {p.items.some(
                                          (item) => item.skipped,
                                        ) && (
                                          <span>
                                            {' '}
                                            ·{' '}
                                            {
                                              p.items.filter(
                                                (item) => item.skipped,
                                              ).length
                                            }{' '}
                                            skipped
                                          </span>
                                        )}
                                        {' · '}
                                        {playlistDuration(p)} seconds
                                        {p.fork ? ' · Linked fork' : ''}
                                        {p.readOnly ? ' · View only' : ''}
                                      </span>
                                    </button>
                                    <ItemMeta
                                      name={p.name}
                                      tags={p.tags}
                                      access={p.accessTags}
                                      onAccess={
                                        !p.readOnly && p.canShare !== false
                                          ? () =>
                                              setAccessResource({
                                                kind: 'playlist',
                                                id: p.id,
                                                name: p.name,
                                              })
                                          : undefined
                                      }
                                      usage={usageLabel(
                                        0,
                                        library.devices.filter(
                                          (d) => d.playlistId === p.id,
                                        ).length,
                                      ).replace(/^on /, 'On ')}
                                    />
                                    {p.forkSyncError && (
                                      <p className="inline-error" role="alert">
                                        Sync paused: {p.forkSyncError}. The last
                                        published version stays on screens.
                                      </p>
                                    )}
                                  </div>
                                  <span
                                    className={`badge ${p.publicationState === 'changes' ? 'amber' : p.publishedAt ? 'green' : ''}`}
                                    title={
                                      p.publishedAt
                                        ? `Last published ${formatCentral(p.publishedAt)}`
                                        : undefined
                                    }
                                  >
                                    {p.publicationState === 'changes'
                                      ? 'Unpublished changes'
                                      : p.publishedAt
                                        ? 'Published'
                                        : 'Draft'}
                                  </span>
                                  <div className="row-actions">
                                    <IconButton
                                      label={`Preview draft ${p.name}`}
                                      disabled={!p.items.length}
                                      onClick={() =>
                                        setPreview({
                                          id: p.id,
                                          version: 'draft',
                                        })
                                      }
                                    >
                                      <Play size={18} />
                                    </IconButton>
                                    <ItemMenu
                                      name={p.name}
                                      actions={[
                                        {
                                          key: 'open',
                                          label: p.readOnly ? 'View' : 'Edit',
                                          icon: <Pencil size={16} />,
                                          onSelect: () => setPlaylist(p),
                                        },
                                        !p.fork && {
                                          key: 'duplicate',
                                          label: 'Duplicate',
                                          icon: <Copy size={16} />,
                                          onSelect: () =>
                                            run(async () => {
                                              await api(
                                                '/api/playlists',
                                                'POST',
                                                {
                                                  name: `${p.name.slice(0, 90)} copy`,
                                                  transition: p.transition,
                                                  tags: p.tags || [],
                                                  managingGroupId:
                                                    focusedHome?.groupId ||
                                                    null,
                                                  items: p.items.map(
                                                    (item) => ({
                                                      slideId: item.slideId,
                                                      duration: item.duration,
                                                      startsAt: item.startsAt,
                                                      expiresAt: item.expiresAt,
                                                      scheduleEnabled:
                                                        item.scheduleEnabled,
                                                    }),
                                                  ),
                                                },
                                              );
                                              await refresh();
                                            }, 'Playlist duplicated'),
                                        },
                                        !!p.publishedAt && {
                                          key: 'fork',
                                          label: 'Fork',
                                          icon: <GitFork size={16} />,
                                          onSelect: () => setForkMaster(p),
                                        },
                                        !p.readOnly && {
                                          key: 'tags',
                                          label: 'Tags',
                                          icon: <Tags size={16} />,
                                          onSelect: () => setTaggedPlaylist(p),
                                        },
                                        !p.readOnly &&
                                          p.canShare !== false && {
                                            key: 'access',
                                            label: 'Manage access',
                                            icon: <Users size={16} />,
                                            onSelect: () =>
                                              setAccessResource({
                                                kind: 'playlist',
                                                id: p.id,
                                                name: p.name,
                                              }),
                                          },
                                        adminControls && {
                                          key: 'history',
                                          label: 'History',
                                          icon: <History size={16} />,
                                          onSelect: () =>
                                            setHistoryView({
                                              kind: 'playlist',
                                              item: { id: p.id, name: p.name },
                                            }),
                                        },
                                        !p.readOnly && {
                                          key: 'delete',
                                          label: 'Delete',
                                          icon: <Trash2 size={16} />,
                                          destructive: true,
                                          onSelect: () =>
                                            setConfirm({
                                              title: `Delete "${p.name}"?`,
                                              description: `This removes the playlist permanently. ${
                                                library.devices
                                                  .filter(
                                                    (d) =>
                                                      d.playlistId === p.id,
                                                  )
                                                  .map((d) => d.name)
                                                  .join(', ') ||
                                                'No visible screens are assigned'
                                              }. Assign another playlist to affected screens first. ${library.playlists.filter((f) => f.fork?.masterId === p.id).length} visible linked playlists depend on it.`,
                                              actionLabel: 'Delete playlist',
                                              action: async () => {
                                                await api(
                                                  `/api/playlists/${p.id}`,
                                                  'DELETE',
                                                );
                                                await refresh();
                                              },
                                            }),
                                        },
                                      ]}
                                    />
                                  </div>
                                </article>
                              ))}
                            </div>
                          ) : (
                            <div className="empty-state">
                              <ListVideo size={38} strokeWidth={1.4} />
                              <h2>A sequence for every screen.</h2>
                              <button
                                className="primary"
                                onClick={() =>
                                  setPlaylist({
                                    id: '',
                                    name: 'Untitled playlist',
                                    ...(focusedHome
                                      ? { managingGroupId: focusedHome.groupId }
                                      : {}),
                                    items: [],
                                  })
                                }
                              >
                                <Plus size={18} />
                                Create your first playlist
                              </button>
                            </div>
                          )}
                        </>,
                      )}
                    </>
                  )}
                  {view === 'devices' && (
                    <>
                      {filterBar(
                        'devices',
                        visibleDevices.length,
                        [
                          { value: 'online', label: 'Connected' },
                          { value: 'offline', label: 'Offline' },
                          { value: 'pending', label: 'Awaiting approval' },
                        ],
                        <fieldset
                          className="slide-view-controls"
                          aria-label="Screen view"
                        >
                          <IconButton
                            label="List view"
                            active={screenLayout === 'list'}
                            onClick={() => setScreenLayout('list')}
                          >
                            <List size={18} />
                          </IconButton>
                          <IconButton
                            label="Grid view"
                            active={screenLayout === 'grid'}
                            onClick={() => setScreenLayout('grid')}
                          >
                            <Grid2X2 size={18} />
                          </IconButton>
                          <IconButton
                            label="Group by site"
                            active={screenGrouping}
                            onClick={() => setScreenGrouping((value) => !value)}
                          >
                            <Store size={18} />
                          </IconButton>
                        </fieldset>,
                      )}
                      {!!library.devices.length && !visibleDevices.length && (
                        <p className="empty-filter-results">
                          No results match these filters. Try another group or
                          clear the filters.
                        </p>
                      )}
                      {!!library.devices.length && (
                        <fieldset
                          className="screen-summary"
                          aria-label="Filter screens by status"
                        >
                          {(
                            [
                              ['online', 'Connected', 'green'],
                              ['offline', 'Offline', 'red'],
                              ['pending', 'Awaiting approval', 'amber'],
                            ] as const
                          ).map(([value, label, tone]) => (
                            <button
                              type="button"
                              key={value}
                              className={`screen-stat${screenCounts[value] ? ` ${tone}` : ''}`}
                              aria-pressed={filters.devices.status === value}
                              onClick={() =>
                                setFilters((current) => ({
                                  ...current,
                                  devices: {
                                    ...current.devices,
                                    status:
                                      current.devices.status === value
                                        ? ''
                                        : value,
                                  },
                                }))
                              }
                            >
                              <strong>{screenCounts[value]}</strong>
                              <span>
                                <span className="status-dot" />
                                {label}
                              </span>
                            </button>
                          ))}
                        </fieldset>
                      )}
                      {library.devices.length ? (
                        <div
                          className="devices-list"
                          data-layout={screenLayout}
                        >
                          {screenGrouping
                            ? screenGroups.map((group) => (
                                <section
                                  key={group.key}
                                  className="screen-site-group"
                                  aria-label={group.label}
                                >
                                  <h2>
                                    {group.label}
                                    <span>
                                      {group.devices.length}{' '}
                                      {group.devices.length === 1
                                        ? 'screen'
                                        : 'screens'}
                                      {group.offline
                                        ? ` · ${group.offline} offline`
                                        : ''}
                                    </span>
                                  </h2>
                                  {group.devices.map(renderDevice)}
                                </section>
                              ))
                            : visibleDevices.map(renderDevice)}
                        </div>
                      ) : (
                        <div className="empty-state">
                          <Monitor size={38} strokeWidth={1.4} />
                          <h2>Ready for your first screen.</h2>
                          {adminControls ? (
                            <button
                              className="primary"
                              onClick={() => {
                                setScreenPlatform('');
                                setAddScreenOpen(true);
                              }}
                            >
                              <Plus size={18} />
                              Add your first screen
                            </button>
                          ) : (
                            <p>
                              Enter the store&apos;s site number on the player.
                              Pending screens appear here for members of its
                              access group.
                            </p>
                          )}
                        </div>
                      )}
                    </>
                  )}
                  {view === 'media' && (
                    <MediaLibrary
                      key={mediaKey}
                      isAdmin={adminControls}
                      assets={library.assets}
                      slides={library.slides}
                      onOpenSlide={(id) => {
                        const slide = library.slides.find((s) => s.id === id);
                        if (slide) setEditing(slide);
                      }}
                      groups={groups}
                      sites={library.sites || []}
                      siteValue={mediaSite}
                      onSiteChange={setMediaSite}
                      siteAssetIds={mediaSiteIds}
                      folders={library.folders}
                      onRefresh={refresh}
                      onUpload={upload}
                      uploading={uploading}
                      onManageAccess={(asset) =>
                        setAccessResource({
                          kind: 'asset',
                          id: asset.id,
                          name: asset.name,
                        })
                      }
                    />
                  )}
                </>
              )}
            </div>
          </main>
          {editing?.readOnly && (
            <Modal
              title={editing.name}
              description="View only. This slide is managed by another group."
              open
              onClose={() => setEditing(null)}
              wide
            >
              <SlideCanvas slide={editing} assets={library.assets} liveData />
            </Modal>
          )}
          {editing && !editing.readOnly && (
            <Editor
              initial={editing}
              feeds={library.dataFeeds || []}
              assets={library.assets}
              fonts={fonts}
              publishedPlaylists={library.playlists.filter((p) =>
                p.publishedSlideIds?.includes(editing.id),
              )}
              screens={library.devices}
              folders={library.folders}
              onRefresh={refresh}
              onUpload={upload}
              uploading={uploading}
              onClose={() => setEditing(null)}
              onSave={async (slide) => {
                const saved = await api<Slide>(
                  slide.id ? `/api/slides/${slide.id}` : '/api/slides',
                  slide.id ? 'PUT' : 'POST',
                  slide,
                );
                await refresh();
                toast(
                  library.playlists.some((p) =>
                    p.publishedSlideIds?.includes(saved.id),
                  )
                    ? 'Slide saved. Screens update on their next sync.'
                    : 'Slide saved',
                );
                return saved;
              }}
            />
          )}
          {playlist?.readOnly && (
            <Modal
              title={playlist.name}
              description="View only. Create a linked fork to customize this playlist for your group."
              open
              onClose={() => setPlaylist(null)}
              wide
            >
              <div className="playlist-fields">
                {playlist.items.map((item, index) => (
                  <div className="sequence-row" key={item.id || index}>
                    <span className="sequence-number">{index + 1}</span>
                    <strong>
                      {library.slides.find((s) => s.id === item.slideId)
                        ?.name || 'Slide'}
                    </strong>
                    <span>
                      {Math.max(
                        2,
                        Math.min(
                          3600,
                          Math.round(
                            item.duration / (playlist.fork?.speed || 1),
                          ),
                        ),
                      )}{' '}
                      seconds
                    </span>
                  </div>
                ))}
              </div>
              <div className="dialog-actions">
                <button
                  onClick={() =>
                    setPreview({ id: playlist.id, version: 'draft' })
                  }
                  disabled={!playlist.items.length}
                >
                  <Play size={16} />
                  Preview
                </button>
                {playlist.publishedAt && (
                  <button
                    className="primary"
                    onClick={() => setForkMaster(playlist)}
                  >
                    <GitFork size={16} />
                    Fork playlist
                  </button>
                )}
              </div>
            </Modal>
          )}
          {playlist && !playlist.readOnly && (
            <PlaylistEditor
              initial={playlist}
              screenCount={
                library.devices.filter((d) => d.playlistId === playlist.id)
                  .length
              }
              slides={library.slides}
              folders={library.slideFolders || []}
              assets={library.assets}
              groups={groups}
              isAdmin={adminControls}
              homeGroupId={focusedHome?.groupId}
              masterName={
                library.playlists.find((p) => p.id === playlist.fork?.masterId)
                  ?.name
              }
              onClose={() => setPlaylist(null)}
              onSave={async (p) => {
                const saved = await savePlaylist(p);
                toast('Draft saved');
                return saved;
              }}
              onSharePlan={(candidate) =>
                api<PlaylistShareChange[]>(
                  `/api/playlists/${candidate.id || 'new'}/share-plan`,
                  'POST',
                  candidate,
                )
              }
              onShare={(id, changes) =>
                api(
                  `/api/playlists/${id || 'new'}/share-apply`,
                  'POST',
                  changes,
                )
              }
              onPublish={async (p) => {
                const saved = await savePlaylist(p);
                await api(`/api/playlists/${saved.id}/publish`, 'POST');
                const next = await api<Library>('/api/library');
                setLibrary(next);
                const published = next.playlists.find(
                  (item) => item.id === saved.id,
                );
                if (!published)
                  throw new Error(
                    'Published playlist is unavailable. Refresh the library.',
                  );
                toast('Playlist published');
                return published;
              }}
              onPreview={(id, version = 'draft') => setPreview({ id, version })}
            />
          )}
          {forkMaster && (
            <Modal
              title="Fork playlist"
              description="Follow the published master while keeping local slides, timing, and order changes. Your fork will not change the master."
              open
              onClose={() => !busy && setForkMaster(null)}
            >
              <form
                className="organization-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  run(async () => {
                    const fork = await api<Playlist>(
                      `/api/playlists/${forkMaster.id}/fork`,
                      'POST',
                      {
                        name: data.get('name'),
                        managingGroupId: data.get('group') || null,
                      },
                    );
                    await refresh();
                    setForkMaster(null);
                    setPlaylist(fork);
                  });
                }}
              >
                <label>
                  Name
                  <input
                    name="name"
                    defaultValue={`${forkMaster.name.slice(0, 90)} fork`}
                    required
                    maxLength={100}
                  />
                </label>
                <label>
                  Managing group
                  <select
                    name="group"
                    aria-label="Managing group"
                    defaultValue={focusedHome?.groupId || ''}
                  >
                    <option value="">Personal (only you)</option>
                    {orderedTree(groups)
                      .filter(
                        ({ item }) =>
                          adminControls ||
                          item.directMember ||
                          item.id === focusedHome?.groupId,
                      )
                      .map(({ item, depth }) => (
                        <option key={item.id} value={item.id}>
                          {indentedName(item.name, depth)}
                        </option>
                      ))}
                  </select>
                </label>
                {error && (
                  <p role="alert" className="inline-error">
                    {error}
                  </p>
                )}
                <button disabled={busy} className="primary">
                  <GitFork size={16} />
                  Create linked fork
                </button>
              </form>
            </Modal>
          )}
          <Modal
            title="Add screen"
            description="Choose the player you want to connect."
            open={addScreenOpen}
            onClose={() => setAddScreenOpen(false)}
          >
            <div className="setup-paths">
              <button
                onClick={() => {
                  setAddScreenOpen(false);
                  setPairOpen(true);
                }}
              >
                <strong>Player already running</strong>
                <span>
                  Enter the eight-character pairing code shown on its display.
                </span>
              </button>
              <button onClick={() => setScreenPlatform('android')}>
                <strong>Android TV</strong>
                <span>
                  Install the Android player, connect to this server, then pair.
                </span>
              </button>
              <button
                onClick={() => {
                  setAddScreenOpen(false);
                  setSetupOpen(true);
                }}
              >
                <strong>Raspberry Pi / Linux</strong>
                <span>
                  Download a connection configuration and follow the
                  installation guide.
                </span>
              </button>
            </div>
            {screenPlatform === 'android' && (
              <div className="setup-next-steps">
                <strong>Connect an Android player</strong>
                <ol>
                  <li>
                    <a
                      href={ANDROID_GITHUB_APK}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Download the Android player
                    </a>{' '}
                    and install it on your TV.
                  </li>
                  <li>
                    Open the player and enter this server address:{' '}
                    <code>{window.location.origin}</code>. The TV must be able
                    to reach this address.
                  </li>
                  <li>
                    Enter the pairing code here, then choose a published
                    playlist.
                  </li>
                </ol>
                <button
                  className="primary"
                  onClick={() => {
                    setAddScreenOpen(false);
                    setPairOpen(true);
                  }}
                >
                  Pair screen
                </button>
              </div>
            )}
          </Modal>
          {setupOpen && (
            <ScreenSetup
              onClose={() => setSetupOpen(false)}
              onPair={() => {
                setSetupOpen(false);
                setPairOpen(true);
              }}
            />
          )}
          {bulkAccessIds && auth.user && (
            <BulkSlideAccessDialog
              slideIds={bulkAccessIds}
              slides={library.slides}
              user={auth.user}
              onClose={() => setBulkAccessIds(null)}
              refresh={refresh}
            />
          )}
          {auth.user && (
            <ResourceAccessDialog
              resource={accessResource}
              user={auth.user}
              onClose={() => setAccessResource(null)}
              refresh={refresh}
            />
          )}
          <HistoryDialog
            open={!!historyView}
            kind={historyView?.kind || 'slide'}
            item={historyView?.item || null}
            onClose={() => setHistoryView(null)}
          />
          <SlideTagsDialog
            slide={taggedSlide}
            existingTags={[
              ...new Set(library.slides.flatMap((slide) => slide.tags || [])),
            ]}
            onClose={() => setTaggedSlide(null)}
            onChanged={refresh}
          />
          <SlideTagsDialog
            slide={taggedPlaylist}
            kind="playlists"
            existingTags={[
              ...new Set(library.playlists.flatMap((item) => item.tags || [])),
            ]}
            onClose={() => setTaggedPlaylist(null)}
            onChanged={refresh}
          />
          {transferDevice && (
            <SiteTransfer
              device={transferDevice}
              sites={library.sites || []}
              onClose={() => setTransferDevice(null)}
              onTransferred={async () => {
                await refresh();
                setTransferDevice(null);
                setNotice(
                  'Transfer requested. Waiting for the player to confirm clearing its previous site.',
                );
              }}
            />
          )}
          <Modal
            title="Pair a screen"
            description="Enter the eight-character code shown on the player display."
            open={pairOpen}
            onClose={() => setPairOpen(false)}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(approve, 'Screen approved');
              }}
            >
              <label>
                Pairing code
                <input
                  value={pairCode}
                  onChange={(e) => {
                    const code = e.target.value.toUpperCase();
                    setPairCode(code);
                    const screen = library.devices.find(
                      (device) => device.code === code,
                    );
                    setPairSiteId(
                      (library.sites || []).find(
                        (site) =>
                          site.siteNumber === screen?.requestedSiteNumber &&
                          !site.archivedAt,
                      )?.id || '',
                    );
                  }}
                  placeholder="A1B2C3D4"
                  minLength={8}
                  maxLength={8}
                  required
                  className="pair-code"
                />
              </label>
              <p className="muted">
                Requested site:{' '}
                {library.devices.find((device) => device.code === pairCode)
                  ?.requestedSiteNumber || 'Not supplied'}
                . Confirm the approved site below.
              </p>
              <label>
                Approved site
                <select
                  aria-label="Approved site"
                  value={pairSiteId}
                  required={!!library.sites?.length}
                  onChange={(event) => setPairSiteId(event.target.value)}
                >
                  <option value="">
                    {library.sites?.length ? 'Choose a site' : 'Unassigned'}
                  </option>
                  {pairingSites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.siteNumber} · {site.name}
                    </option>
                  ))}
                </select>
              </label>
              {error && (
                <p role="alert" className="inline-error">
                  {error}
                </p>
              )}
              <button className="primary" disabled={busy}>
                <Check size={18} />
                Approve screen
              </button>
            </form>
          </Modal>
          <Modal
            title={confirm?.title || 'Confirm'}
            destructive
            description={
              confirm?.description || 'This action cannot be undone.'
            }
            open={!!confirm}
            onClose={() => setConfirm(null)}
          >
            {!!confirm?.dependencies?.length && (
              <div className="dependency-list">
                <p>
                  Remove this slide from these playlists, then save and publish
                  them before deleting it:
                </p>
                {confirm.dependencies.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setConfirm(null);
                      navigateView('playlists');
                      setPlaylist(p);
                    }}
                  >
                    Open {p.name}
                  </button>
                ))}
              </div>
            )}
            <div className="dialog-actions">
              <button onClick={() => setConfirm(null)}>Cancel</button>
              <button
                className="danger"
                disabled={busy || !!confirm?.dependencies?.length}
                onClick={() =>
                  run(async () => {
                    await confirm!.action();
                    toast(
                      completedLabel(confirm!.actionLabel || 'Delete item'),
                    );
                    setConfirm(null);
                  })
                }
              >
                {confirm?.actionLabel || 'Delete'}
              </button>
            </div>
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}
          </Modal>
          <Modal
            title={
              preview?.version === 'published'
                ? 'Published playlist preview'
                : 'Draft playlist preview'
            }
            description={
              preview?.version === 'published'
                ? 'The version sent to screens.'
                : 'Preview of the saved draft. Playlist edits require publishing to reach screens.'
            }
            open={!!preview}
            onClose={() => setPreview(null)}
            wide
          >
            {preview && (
              <label>
                Preview site
                <select
                  aria-label="Preview site"
                  value={previewSiteId}
                  onChange={(event) => setPreviewSiteId(event.target.value)}
                >
                  <option value="">Choose a site for shared metrics</option>
                  {(library.sites || [])
                    .filter((site) => !site.archivedAt)
                    .map((site) => (
                      <option key={site.id} value={site.id}>
                        {site.siteNumber} · {site.name}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {preview && (
              <iframe
                title="Playlist preview"
                className="preview-frame"
                src={`/player/?preview=${preview.id}&version=${preview.version}${previewSiteId ? `&siteId=${encodeURIComponent(previewSiteId)}` : ''}`}
                allow="fullscreen"
              />
            )}
          </Modal>
          <Toaster />
        </SidebarProvider>
      )}
      {auth?.authenticated && uploadNotice}
    </TooltipProvider>
  );
}

function DeviceRow({
  device,
  sites,
  onSiteAssign,
  onTransfer,
  playlists,
  onRename,
  onSave,
  onApprove,
  onCommand,
  onDelete,
  onManageAccess,
  onHistory,
  busy,
  canManage,
  canApprove,
}: {
  device: Device;
  sites: NonNullable<Library['sites']>;
  onSiteAssign: (siteId: string) => void;
  onTransfer: () => void;
  canManage: boolean;
  canApprove: boolean;
  playlists: Playlist[];
  onRename: (name: string) => Promise<void>;
  onSave: (d: Device) => void;
  onApprove: () => void;
  onCommand: (type: 'refresh' | 'reboot') => void;
  onDelete: () => void;
  onManageAccess: () => void;
  onHistory: () => void;
  busy: boolean;
}) {
  const [assignSite, setAssignSite] = useState('');
  const [name, setName] = useState(device.name);
  const [editingName, setEditingName] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(false);
  useEffect(() => setName(device.name), [device.name]);
  const saveName = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName === device.name || savingName) return;
    setSavingName(true);
    setNameError('');
    try {
      await onRename(trimmedName);
      setEditingName(false);
    } catch (error) {
      setNameError((error as Error).message);
    } finally {
      setSavingName(false);
    }
  };
  const online = connectionState(device) === 'online';
  const assignedPlaylist = playlists.find((p) => p.id === device.playlistId);
  const playback = playbackState(device, assignedPlaylist);
  const controls = (
    <div className="device-controls">
      <label>
        Playlist
        <select
          value={device.playlistId || ''}
          disabled={busy}
          onChange={(e) =>
            onSave({ ...device, playlistId: e.target.value || null })
          }
        >
          <option value="">Unassigned</option>
          {playlists.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.publishedAt ? '' : ' (draft)'}
            </option>
          ))}
        </select>
      </label>
      <label>
        Rotation
        <select
          value={device.rotation}
          disabled={busy}
          onChange={(e) =>
            onSave({
              ...device,
              rotation: Number(e.target.value) as Device['rotation'],
            })
          }
        >
          {[0, 90, 180, 270].map((r) => (
            <option key={r} value={r}>
              {r} degrees
            </option>
          ))}
        </select>
      </label>
      <label className="switch-label" htmlFor={`blank-${device.id}`}>
        Blank screen
        <Switch
          id={`blank-${device.id}`}
          checked={device.blank}
          disabled={busy}
          onCheckedChange={(blank) => onSave({ ...device, blank })}
        />
      </label>
    </div>
  );
  return (
    <article className={`device-row${device.approved ? '' : ' is-pending'}`}>
      <div className="device-identity">
        <Monitor size={25} />
        <div>
          {editingName ? (
            <form className="screen-name-edit" onSubmit={saveName}>
              <input
                aria-label="Screen name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                required
                disabled={savingName}
              />
              <button
                className="primary"
                type="submit"
                disabled={
                  savingName || !name.trim() || name.trim() === device.name
                }
              >
                {savingName ? 'Saving…' : 'Save'}
              </button>
              <button
                type="button"
                disabled={savingName}
                onClick={() => {
                  setName(device.name);
                  setNameError('');
                  setEditingName(false);
                }}
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="screen-name-display">
              {device.approved || canManage ? (
                <button
                  type="button"
                  className="screen-name-button"
                  title="Click to rename"
                  onClick={() => setEditingName(true)}
                >
                  <strong>{device.name}</strong>
                </button>
              ) : (
                <strong>{device.name}</strong>
              )}
            </div>
          )}
          {nameError && <p className="inline-error">{nameError}</p>}
          <span className="device-meta">
            <span
              title={
                device.lastSeen ? formatCentral(device.lastSeen) : undefined
              }
            >
              {device.lastSeen
                ? `Last seen ${formatAgo(device.lastSeen)}`
                : 'Never connected'}
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              {device.siteId
                ? (() => {
                    const site = sites.find(
                      (item) => item.id === device.siteId,
                    );
                    return site
                      ? `Site ${site.siteNumber} · ${site.name}`
                      : 'Site unavailable';
                  })()
                : device.requestedSiteNumber
                  ? `Requested site ${device.requestedSiteNumber} · Not assigned`
                  : 'Site unassigned'}
            </span>
            {device.approved && (
              <>
                <span aria-hidden="true"> · </span>
                <output
                  className={`playback-state ${playback === 'Playback error' ? 'error' : ''}`}
                  title="Connection is based on the player heartbeat. Playback is reported by the player."
                >
                  {playback}
                </output>
              </>
            )}
          </span>
        </div>
        {device.approved && controls}
        <span
          className={`badge ${!device.approved ? 'amber' : online ? 'green' : 'red'}`}
        >
          {!device.approved
            ? 'Awaiting approval'
            : online
              ? 'Connected'
              : 'Offline'}
        </span>
        {!device.approved && canApprove && (
          <button type="button" className="primary" onClick={onApprove}>
            <Check size={16} /> Approve
          </button>
        )}
        <ItemMenu
          name={device.name}
          actions={[
            (device.approved || canManage) && {
              key: 'rename',
              label: 'Rename',
              icon: <Pencil size={16} />,
              onSelect: () => setEditingName(true),
            },
            device.approved &&
              device.canShare !== false && {
                key: 'access',
                label: 'Manage access',
                icon: <Users size={16} />,
                onSelect: onManageAccess,
              },
            device.approved &&
              !!device.siteId &&
              canManage && {
                key: 'transfer',
                label: 'Transfer site',
                ariaLabel: `Transfer ${device.name} to another site`,
                icon: <ArrowLeftRight size={16} />,
                disabled:
                  busy ||
                  (!!device.siteTransfer && !device.siteTransfer.clearedAt),
                onSelect: onTransfer,
              },
            device.approved && {
              key: 'refresh',
              label: 'Refresh content',
              ariaLabel: `Refresh content on ${device.name}`,
              icon: <RefreshCw size={16} />,
              disabled: busy,
              onSelect: () => onCommand('refresh'),
            },
            device.approved && {
              key: 'restart',
              label: 'Restart player',
              ariaLabel: `Restart ${device.name}`,
              icon: <Power size={16} />,
              disabled: busy,
              onSelect: () => onCommand('reboot'),
            },
            device.approved &&
              canManage && {
                key: 'history',
                label: 'History',
                icon: <History size={16} />,
                onSelect: onHistory,
              },
            canManage && {
              key: 'delete',
              label: device.approved ? 'Revoke screen' : 'Remove',
              ariaLabel: device.approved
                ? `Revoke ${device.name}`
                : `Remove pending screen ${device.name}`,
              icon: <Trash2 size={16} />,
              destructive: true,
              onSelect: onDelete,
            },
          ]}
        />
      </div>
      {device.siteTransfer && (
        <p className="muted">
          {device.siteTransfer.clearedAt
            ? 'Previous site cache cleared'
            : 'Transfer pending · waiting for the player to clear its previous site'}
        </p>
      )}
      {device.approved && !device.siteId && canManage && sites.length > 0 && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSiteAssign(assignSite);
          }}
        >
          <label>
            Assign site
            <select
              aria-label={`Assign site for ${device.name}`}
              value={assignSite}
              required
              onChange={(event) => setAssignSite(event.target.value)}
            >
              <option value="">Choose a site</option>
              {sites
                .filter((site) => !site.archivedAt)
                .map((site) => (
                  <option key={site.id} value={site.id}>
                    {site.siteNumber} · {site.name}
                  </option>
                ))}
            </select>
          </label>
          <button disabled={busy}>Assign site</button>
          <p className="muted">
            Requires player 0.15.1 or newer for the first site assignment.
          </p>
        </form>
      )}
      {device.approved ? (
        <>
          {device.command && (
            <p className="device-message">
              {device.command.type === 'reboot' ? 'Restart' : 'Refresh'} queued
            </p>
          )}
          {device.status?.error && (
            <p role="alert" className="inline-error">
              {device.status.error}
            </p>
          )}
          {device.status?.playback?.error && (
            <p role="alert" className="inline-error">
              {device.status.playback.error}
            </p>
          )}
          <details
            className="device-diagnostics"
            onToggle={(event) => setDetailsOpen(event.currentTarget.open)}
          >
            <summary aria-label={`Details for ${device.name}`}>Details</summary>
            {detailsOpen && (
              <div className="device-diagnostics-content">
                <dl className="device-diagnostics-list">
                  <div>
                    <dt>Player ID</dt>
                    <dd>
                      <code>{device.id}</code>
                    </dd>
                  </div>
                  {device.status?.version && (
                    <div>
                      <dt>Player version</dt>
                      <dd>{device.status.version}</dd>
                    </div>
                  )}
                  {device.status?.revision && (
                    <div>
                      <dt>Playlist revision</dt>
                      <dd>
                        <code>{device.status.revision}</code>
                      </dd>
                    </div>
                  )}
                  {device.status?.playback && (
                    <div>
                      <dt>Playback</dt>
                      <dd>{device.status.playback.phase}</dd>
                    </div>
                  )}
                  {device.status?.playback?.preparationMs !== undefined && (
                    <div>
                      <dt>Last preparation</dt>
                      <dd>{device.status.playback.preparationMs} ms</dd>
                    </div>
                  )}
                  {device.status?.playback?.missedDeadlines !== undefined && (
                    <div>
                      <dt>Delayed switches</dt>
                      <dd>{device.status.playback.missedDeadlines}</dd>
                    </div>
                  )}
                </dl>
                {/* A Pi recovery service reports its phase; Android does not. */}
                {device.status?.recovery && (
                  <DeviceRecovery
                    id={device.id}
                    phase={device.status.recovery}
                  />
                )}
              </div>
            )}
          </details>
        </>
      ) : (
        <p className="device-message">
          {canApprove
            ? 'Approve this screen with the pairing code it shows to start playback.'
            : 'An administrator needs to approve this screen before it plays anything.'}
        </p>
      )}
    </article>
  );
}

function PropertySection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="property-section" aria-label={title}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function Editor({
  publishedPlaylists,
  screens,
  feeds,
  initial,
  assets,
  fonts,
  folders,
  onRefresh,
  onClose,
  onSave,
  onUpload,
  uploading,
}: {
  uploading: boolean;
  feeds: import('./types').DataFeed[];
  publishedPlaylists: Playlist[];
  screens: Device[];
  initial: Slide;
  assets: Asset[];
  fonts: CustomFont[];
  folders: MediaFolder[];
  onRefresh: () => Promise<void>;
  onClose: () => void;
  onSave: (s: Slide) => Promise<Slide>;
  onUpload: MediaUploadBatch;
}) {
  const [slide, setSlide] = useState<Slide>(structuredClone(initial));
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [selected, setSelected] = useState<string | null>(
    initial.layers[0]?.id || null,
  );
  const [arrangeMode, setArrangeMode] = useState(false);
  const [arrangeIds, setArrangeIds] = useState<string[]>([]);
  function toggleArrange(id: string) {
    setArrangeIds((ids) =>
      ids.includes(id) ? ids.filter((entry) => entry !== id) : [...ids, id],
    );
  }
  function selectAdditively(id: string) {
    setCropMode(false);
    if (arrangeMode) {
      toggleArrange(id);
    } else {
      setArrangeMode(true);
      setArrangeIds(selected === id ? [] : selected ? [selected, id] : [id]);
    }
  }
  const editedStarterLayers = useRef(new Set<string>());
  const [past, setPast] = useState<Slide[]>([]);
  const [future, setFuture] = useState<Slide[]>([]);
  const [media, setMedia] = useState<'add' | { replace: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cropMode, setCropMode] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<
    'canvas' | 'layers' | 'properties'
  >(initial.layers.length ? 'properties' : 'layers');
  const [mobileViewport, setMobileViewport] = useState<{
    height: number;
    top: number;
  } | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    function resizeEditor() {
      setMobileViewport(
        window.innerWidth < 768
          ? {
              height: viewport?.height ?? window.innerHeight,
              top: viewport?.offsetTop ?? 0,
            }
          : null,
      );
    }
    resizeEditor();
    viewport?.addEventListener('resize', resizeEditor);
    viewport?.addEventListener('scroll', resizeEditor);
    window.addEventListener('resize', resizeEditor);
    return () => {
      viewport?.removeEventListener('resize', resizeEditor);
      viewport?.removeEventListener('scroll', resizeEditor);
      window.removeEventListener('resize', resizeEditor);
    };
  }, []);
  const dirty = JSON.stringify(slide) !== saved;
  const current = slide.layers.find((l) => l.id === selected);
  const currentAsset = assets.find((asset) => asset.id === current?.assetId);
  // Images on a 4K slide that can only be sent at 1080p.
  const missingUhd = slide.uhd
    ? slide.layers.filter(
        (layer) =>
          layer.type === 'image' &&
          !layer.removedMedia &&
          !assets.find((asset) => asset.id === layer.assetId)?.uhd,
      ).length
    : 0;
  const navigation = useUnsavedNavigation(dirty, onClose);
  function showProperties() {
    setMobilePanel('properties');
    if (window.innerWidth < 768)
      requestAnimationFrame(() =>
        document
          .getElementById('editor-properties-panel')
          ?.focus({ preventScroll: true }),
      );
  }
  function preserveEditedStarters(next: Slide): Slide {
    return {
      ...next,
      layers: next.layers.map((layer) => {
        if (!editedStarterLayers.current.has(layer.id)) return layer;
        const { starterText: _starterText, ...content } = layer;
        return content;
      }),
    };
  }
  function change(next: Slide, history = true) {
    if (history) {
      setPast((p) => [...p.slice(-49), slide]);
      setFuture([]);
    }
    setSlide(preserveEditedStarters(next));
  }
  function patchLayer(patch: Partial<Layer>) {
    if (!current) return;
    if (
      current.lockMode === 'full' &&
      (!Object.hasOwn(patch, 'lockMode') ||
        Object.keys(patch).some((key) => key !== 'lockMode'))
    )
      return;
    if (
      current.lockMode === 'movement' &&
      (patch.x !== undefined || patch.y !== undefined)
    )
      return;
    const next = { ...current, ...patch };
    if (patch.text !== undefined && patch.text !== current.text) {
      if (current.starterText) editedStarterLayers.current.add(current.id);
      delete next.starterText;
    }
    if (
      (current.type === 'image' || current.type === 'video') &&
      current.lockAspect !== false &&
      (patch.width !== undefined || patch.height !== undefined)
    ) {
      Object.assign(
        next,
        resizeLayer(
          current,
          'se',
          patch.width === undefined ? 0 : patch.width - current.width,
          patch.height === undefined ? 0 : patch.height - current.height,
          true,
        ),
      );
    }
    if (current.lockMode === 'movement') {
      next.width = Math.min(next.width, 100 - current.x);
      next.height = Math.min(next.height, 100 - current.y);
    } else {
      next.x = Math.min(next.x, 100 - next.width);
      next.y = Math.min(next.y, 100 - next.height);
    }
    change({
      ...slide,
      layers: slide.layers.map((l) => (l.id === selected ? next : l)),
    });
  }
  function add(
    type: Layer['type'] | 'forecast-card',
    assetId?: string,
    shapeKind?: 'circle' | 'rectangle',
    dataMode?: (typeof dataModes)[number]['mode'],
  ) {
    setArrangeMode(false);
    const layer = newLayer(
      type === 'forecast-card' ? 'weather' : type,
      assetId,
    );
    if (type === 'forecast-card') {
      layer.weather!.layout = 'forecast-card';
      layer.weather!.mode = 'six-hour';
      layer.width = 40;
      layer.height = 70;
    }
    if (type === 'data') {
      layer.data!.mode = dataMode === 'table' ? 'bar' : dataMode || 'metric';
      layer.data!.card = {
        ...dataCardSettings(layer.data!),
        rows: dataMode === 'bar' ? 'bars' : 'table',
      };
      layer.data!.title =
        dataModes.find((m) => m.mode === (dataMode || 'metric'))?.label ||
        'Data';
      if (dataMode === 'table') {
        layer.data!.card = {
          ...dataCardSettings(layer.data!),
          style: 'split',
          rows: 'table',
          maxRows: 8,
        };
        layer.height = 70;
      }
      const expected =
        layer.data!.mode === 'line'
          ? 'series'
          : layer.data!.mode === 'bar'
            ? 'categories'
            : 'number';
      const matches = feeds.filter((f) =>
        f.fields.some((v) => v.type === expected),
      );
      // New widgets follow each screen's store whenever a store source fits.
      const feed =
        matches.find((f) => f.siteId && f.applicationId && f.sourceKey) ||
        matches[0];
      layer.data!.feedId = feed?.id || null;
      if (feed?.siteId && feed.applicationId && feed.sourceKey)
        layer.data!.siteBinding = {
          applicationId: feed.applicationId,
          sourceKey: feed.sourceKey,
        };
      layer.data!.field =
        feed?.fields.find((v) => v.type === expected)?.key || '';
    }
    if (type === 'shape') {
      layer.shape!.kind = shapeKind || 'rectangle';
      layer.width = 25;
      layer.height = Math.min(80, (25 * slide.width) / slide.height);
    }
    const background = slide.background
      .slice(1)
      .match(/../g)!
      .map((v) => parseInt(v, 16));
    layer.color =
      background[0] * 0.299 + background[1] * 0.587 + background[2] * 0.114 <
      140
        ? '#ffffff'
        : '#202923';
    const asset = assets.find((a) => a.id === assetId);
    if ((type === 'image' || type === 'video') && asset) {
      layer.height =
        (((layer.width * slide.width) / slide.height) * asset.height) /
        asset.width;
      if (layer.height > 80) {
        layer.width *= 80 / layer.height;
        layer.height = 80;
      }
      layer.width = Math.max(1, layer.width);
      layer.height = Math.max(1, layer.height);
    }
    placeClear(layer, slide.layers);
    change({ ...slide, layers: [...slide.layers, layer] });
    setSelected(layer.id);
    showProperties();
    setMedia(null);
  }
  function chooseImage(assetId: string) {
    const asset = assets.find((entry) => entry.id === assetId);
    if (!asset) return;
    const kind = asset.kind === 'video' ? 'video' : 'image';
    if (media === 'add') {
      if (
        kind === 'video' &&
        slide.layers.some(
          (layer) => layer.type === 'video' && !layer.removedMedia,
        )
      ) {
        setError(
          'A slide can contain one video. Replace the existing video first.',
        );
        return;
      }
      add(kind, assetId);
    } else if (media && typeof media === 'object') {
      const target = slide.layers.find((layer) => layer.id === media.replace);
      if (
        (target?.type === 'image' || target?.type === 'video') &&
        target.type !== kind
      ) {
        setError(
          `Choose a ${target.type} to replace this layer. Image and video layers keep their media type.`,
        );
        return;
      }
      if (
        (target?.type === 'image' || target?.type === 'video') &&
        target.type === kind &&
        target.lockMode !== 'full'
      ) {
        change({
          ...slide,
          layers: slide.layers.map((layer) =>
            layer.id === target.id
              ? {
                  ...layer,
                  assetId,
                  removedMedia: undefined,
                  cropX: 50,
                  cropY: 50,
                  cropZoom: 1,
                }
              : layer,
          ),
        });
      }
    }
    setMedia(null);
  }
  const affectsPublished = publishedPlaylists.length > 0;
  const affectedScreens = screens.filter((d) =>
    publishedPlaylists.some((p) => p.id === d.playlistId),
  );
  // One Save button; a short note says when saving reaches screens.
  const liveNote = affectsPublished
    ? `Live on ${publishedPlaylists.length} ${publishedPlaylists.length === 1 ? 'playlist' : 'playlists'}${affectedScreens.length ? ` · ${affectedScreens.length} ${affectedScreens.length === 1 ? 'screen updates' : 'screens update'} on save` : ''}`
    : '';
  async function save() {
    if (!dirty && !slide.id) {
      onClose();
      return true;
    }
    setBusy(true);
    setError('');
    try {
      const result = await onSave(slide);
      setSlide(result);
      setSaved(JSON.stringify(result));
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  function deleteSelection() {
    const ids = arrangeMode ? arrangeIds : selected ? [selected] : [];
    const removable = new Set(
      slide.layers
        .filter((l) => ids.includes(l.id) && l.lockMode !== 'full')
        .map((l) => l.id),
    );
    if (!removable.size) return;
    change({
      ...slide,
      layers: slide.layers.filter((l) => !removable.has(l.id)),
    });
    setSelected(null);
    setArrangeIds([]);
  }
  function reorder(direction: number) {
    if (!current) return;
    const layers = [...slide.layers];
    const index = layers.findIndex((l) => l.id === selected),
      target = index + direction;
    if (target < 0 || target >= layers.length) return;
    [layers[index], layers[target]] = [layers[target], layers[index]];
    change({ ...slide, layers });
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) navigation.requestLeave();
      }}
    >
      <DialogContent
        fullScreen
        showCloseButton={false}
        className="editor-overlay slide-editor"
        onKeyDown={(event) => {
          const target = event.target as HTMLElement;
          if (
            event.key !== 'Delete' ||
            busy ||
            target.closest(
              'input, textarea, select, [contenteditable="true"], [role="combobox"]',
            )
          )
            return;
          if (target.closest('[role="dialog"]') !== event.currentTarget) return;
          event.preventDefault();
          deleteSelection();
        }}
        data-mobile-panel={mobilePanel}
        style={
          mobileViewport
            ? {
                height: mobileViewport.height,
                top: mobileViewport.top,
                bottom: 'auto',
              }
            : undefined
        }
      >
        <DialogTitle className="sr-only">Edit slide</DialogTitle>
        <DialogDescription className="sr-only">
          Edit content, layout, appearance, and layer order.
        </DialogDescription>
        <header className="editor-header">
          <IconButton
            label="Back to slides"
            onClick={() => navigation.requestLeave()}
            disabled={busy}
          >
            <ArrowLeft size={20} />
          </IconButton>
          <div className="editor-title">
            <input
              aria-label="Slide name"
              disabled={busy}
              value={slide.name}
              onChange={(e) => change({ ...slide, name: e.target.value })}
              maxLength={100}
            />
            <span aria-live="polite">
              {dirty
                ? 'Unsaved changes'
                : slide.id
                  ? 'All changes saved'
                  : 'New draft · not saved'}
            </span>
            {liveNote && (
              <span
                className="editor-live-note"
                title={`Playlists: ${publishedPlaylists.map((p) => p.name).join(', ')}.${affectedScreens.length ? ` Screens: ${affectedScreens.map((d) => d.name).join(', ')}.` : ''} Connected players receive changes on their next sync. Playlist order and timing still require publishing.`}
              >
                {liveNote}
              </span>
            )}
          </div>
          <div className="editor-header-actions">
            <IconButton
              label="Undo"
              disabled={busy || !past.length}
              onClick={() => {
                setFuture((f) => [slide, ...f]);
                setSlide(preserveEditedStarters(past[past.length - 1]));
                setPast((p) => p.slice(0, -1));
              }}
            >
              <Undo2 size={18} />
            </IconButton>
            <IconButton
              label="Redo"
              disabled={busy || !future.length}
              onClick={() => {
                setPast((p) => [...p, slide]);
                setSlide(preserveEditedStarters(future[0]));
                setFuture((f) => f.slice(1));
              }}
            >
              <Redo2 size={18} />
            </IconButton>
            <button
              className="primary"
              aria-label="Save slide"
              disabled={busy || !slide.name.trim() || (!slide.id && !dirty)}
              onClick={save}
            >
              <Save size={17} />
              Save
            </button>
          </div>
        </header>
        <div className="editor-ribbon" role="toolbar" aria-label="Slide tools">
          <fieldset>
            <legend>Insert</legend>
            <button onClick={() => add('text')}>
              <Type size={16} /> Text box
            </button>
            <button onClick={() => setMedia('add')}>
              <ImagePlus size={16} /> Image / video
            </button>
            <InsertMenu
              label="Shape"
              icon={<Square size={16} />}
              items={[
                {
                  label: 'Rectangle',
                  name: 'Add rectangle',
                  icon: <Square size={16} />,
                  onSelect: () => add('shape', undefined, 'rectangle'),
                },
                {
                  label: 'Circle',
                  name: 'Add circle',
                  icon: <Circle size={16} />,
                  onSelect: () => add('shape', undefined, 'circle'),
                },
              ]}
            />
            <InsertMenu
              label="Widgets"
              icon={<LayoutGrid size={16} />}
              items={[
                {
                  label: 'Clock',
                  name: 'Add clock widget',
                  icon: <Clock size={16} />,
                  onSelect: () => add('clock'),
                },
                {
                  label: 'Weather',
                  name: 'Add weather widget',
                  icon: <CloudSun size={16} />,
                  onSelect: () => add('weather'),
                },
                {
                  label: 'Forecast card',
                  name: 'Add forecast card',
                  icon: <CloudSun size={16} />,
                  onSelect: () => add('forecast-card'),
                },
                {
                  label: 'Counter',
                  name: 'Add counter widget',
                  icon: <Timer size={16} />,
                  onSelect: () => add('counter'),
                },
                {
                  label: 'Stocks',
                  name: 'Add stock tracker',
                  icon: <TrendingUp size={16} />,
                  onSelect: () => add('stocks'),
                },
                ...dataModes.map(({ mode, label, icon: Icon }) => ({
                  label,
                  name: `Add ${label.toLowerCase()} widget`,
                  icon: <Icon size={16} />,
                  onSelect: () => add('data', undefined, undefined, mode),
                  group: 'Data',
                })),
              ]}
            />
          </fieldset>
          <fieldset>
            <legend>Slide</legend>
            <select
              aria-label="Slide orientation"
              title="4K slides keep the same layout and send 4K copies of their images to 4K screens. Other screens, and all videos, use the 1080p copy."
              value={`${slide.width > slide.height ? 'landscape' : 'portrait'}${slide.uhd ? '-4k' : ''}`}
              onChange={(e) => {
                const portrait = e.target.value.startsWith('portrait');
                const { uhd: _uhd, ...rest } = slide;
                change({
                  ...rest,
                  width: portrait ? 1080 : 1920,
                  height: portrait ? 1920 : 1080,
                  ...(e.target.value.endsWith('-4k') ? { uhd: true } : {}),
                });
              }}
            >
              <option value="landscape">Landscape · 16:9</option>
              <option value="portrait">Portrait · 9:16</option>
              <option value="landscape-4k">Landscape 4K · 3840×2160</option>
              <option value="portrait-4k">Portrait 4K · 2160×3840</option>
            </select>
            {slide.uhd && missingUhd > 0 && (
              <span
                className="slide-uhd-note"
                role="note"
                title="These were uploaded at 1080p or smaller, so 4K screens show them at 1080p. Upload the original files again to get 4K copies."
              >
                {missingUhd} {missingUhd === 1 ? 'image' : 'images'} without 4K
                copy
              </span>
            )}
            <label className="editor-background">
              Background
              <input
                type="color"
                aria-label="Slide background"
                disabled={busy}
                value={slide.background}
                onChange={(e) =>
                  change({ ...slide, background: e.target.value })
                }
              />
            </label>
          </fieldset>
          {current?.type === 'text' && (
            <fieldset
              className="ribbon-text"
              disabled={current.lockMode === 'full'}
            >
              <legend>Text</legend>
              <select
                aria-label="Toolbar font"
                value={
                  current.fontId
                    ? `custom:${current.fontId}`
                    : `system:${current.fontFamily || 'Arial'}`
                }
                onChange={(e) =>
                  patchLayer(
                    e.target.value.startsWith('custom:')
                      ? { fontId: e.target.value.slice(7) }
                      : {
                          fontFamily: e.target.value.slice(7),
                          fontId: undefined,
                        },
                  )
                }
              >
                {systemFonts.map((font) => (
                  <option key={font} value={`system:${font}`}>
                    {font}
                  </option>
                ))}
                {fonts.map((font) => (
                  <option key={font.id} value={`custom:${font.id}`}>
                    {font.family}
                  </option>
                ))}
              </select>
              <input
                className="ribbon-size"
                aria-label="Toolbar font size"
                title="Font size"
                type="number"
                min={12}
                max={400}
                value={current.fontSize}
                onChange={(e) =>
                  e.target.value &&
                  patchLayer({
                    fontSize: Math.max(12, Math.min(400, +e.target.value)),
                    autoSize: false,
                  })
                }
              />
              <button
                className="ribbon-auto"
                aria-label="Fit text to box"
                title="Shrink or grow the text to fill the box"
                aria-pressed={!!current.autoSize}
                onClick={() => patchLayer({ autoSize: !current.autoSize })}
              >
                Auto fit
              </button>
              <fieldset className="ribbon-group" aria-label="Text style">
                <button
                  className="ribbon-icon"
                  aria-label="Toolbar bold"
                  title="Bold"
                  aria-pressed={current.bold}
                  onClick={() => patchLayer({ bold: !current.bold })}
                >
                  <b>B</b>
                </button>
                <button
                  className="ribbon-icon"
                  aria-label="Italic"
                  title="Italic"
                  aria-pressed={!!current.italic}
                  onClick={() => patchLayer({ italic: !current.italic })}
                >
                  <i>I</i>
                </button>
                <button
                  className="ribbon-icon"
                  aria-label="Underline"
                  title="Underline"
                  aria-pressed={!!current.underline}
                  onClick={() => patchLayer({ underline: !current.underline })}
                >
                  <u>U</u>
                </button>
              </fieldset>
              <span className="ribbon-color" title="Text color">
                <span
                  className="ribbon-color-letter"
                  aria-hidden="true"
                  style={{ borderBottomColor: current.color }}
                >
                  A
                </span>
                <input
                  aria-label="Toolbar text color"
                  type="color"
                  value={current.color}
                  onChange={(e) => patchLayer({ color: e.target.value })}
                />
              </span>
              <select
                className="ribbon-spacing"
                aria-label="Line spacing"
                title="Line spacing"
                value={current.lineSpacing || 1.15}
                onChange={(e) => patchLayer({ lineSpacing: +e.target.value })}
              >
                {[1, 1.15, 1.5, 2, 3].map((spacing) => (
                  <option key={spacing} value={spacing}>
                    Spacing {spacing}×
                  </option>
                ))}
              </select>
              <fieldset className="ribbon-group" aria-label="Alignment">
                {(
                  [
                    ['left', AlignLeft],
                    ['center', AlignCenter],
                    ['right', AlignRight],
                  ] as const
                ).map(([align, Icon]) => (
                  <button
                    key={align}
                    className="ribbon-icon"
                    aria-label={`Align ${align}`}
                    title={`Align ${align}`}
                    aria-pressed={current.align === align}
                    onClick={() => patchLayer({ align })}
                  >
                    <Icon size={17} />
                  </button>
                ))}
              </fieldset>
            </fieldset>
          )}
        </div>
        {/* Under the toolbar so it shows whichever panel is open on a phone. */}
        {error && (
          <div className="inline-error editor-error" role="alert">
            {error}
          </div>
        )}
        <div className="editor-body" inert={busy}>
          <nav className="editor-panel-navigation" aria-label="Editor panels">
            {(
              [
                ['canvas', 'Canvas', LayoutTemplate],
                ['layers', 'Layers', Layers],
                ['properties', 'Properties', Settings],
              ] as const
            ).map(([panel, label, Icon]) => (
              <button
                key={panel}
                type="button"
                aria-pressed={mobilePanel === panel}
                aria-controls={`editor-${panel}-panel`}
                onClick={() => setMobilePanel(panel)}
              >
                <Icon size={17} />
                {label}
              </button>
            ))}
          </nav>
          <aside
            className="layer-panel"
            id="editor-layers-panel"
            aria-label="Layers and canvas settings"
          >
            <h2>
              <Layers size={16} />
              Layers <span>{slide.layers.length}</span>
            </h2>
            <div className="arrange-selection">
              <button
                type="button"
                aria-pressed={arrangeMode}
                onClick={() => {
                  setArrangeMode(!arrangeMode);
                  setCropMode(false);
                  setArrangeIds(selected ? [selected] : []);
                }}
              >
                {arrangeMode ? 'Done arranging' : 'Arrange layers'}
              </button>
              {arrangeMode && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setArrangeIds(
                        slide.layers
                          .filter((layer) => layer.type === 'data')
                          .map((layer) => layer.id),
                      )
                    }
                  >
                    Select all cards
                  </button>
                  <button type="button" onClick={() => setArrangeIds([])}>
                    Clear selection
                  </button>
                  <span aria-live="polite">
                    {
                      slide.layers.filter((layer) =>
                        arrangeIds.includes(layer.id),
                      ).length
                    }{' '}
                    selected
                  </span>
                </>
              )}
            </div>
            <div className="layer-list">
              {[...slide.layers].reverse().map((layer, i) => (
                <div className="arrange-layer-row" key={layer.id}>
                  {arrangeMode && (
                    <input
                      type="checkbox"
                      aria-label={`Select layer ${slide.layers.length - i} for arrangement`}
                      checked={arrangeIds.includes(layer.id)}
                      onChange={() => toggleArrange(layer.id)}
                    />
                  )}
                  <button
                    className={
                      (
                        arrangeMode
                          ? arrangeIds.includes(layer.id)
                          : selected === layer.id
                      )
                        ? 'chosen'
                        : ''
                    }
                    onClick={(event) => {
                      if (event.ctrlKey || event.metaKey) {
                        selectAdditively(layer.id);
                        showProperties();
                        return;
                      }
                      if (arrangeMode) {
                        toggleArrange(layer.id);
                        return;
                      }
                      if (layer.id !== selected) setCropMode(false);
                      setSelected(layer.id);
                      showProperties();
                    }}
                  >
                    {layer.type === 'data' ? (
                      <Database size={16} />
                    ) : layer.type === 'stocks' ? (
                      <TrendingUp size={16} />
                    ) : layer.type === 'shape' ? (
                      layer.shape?.kind === 'circle' ? (
                        <Circle size={16} />
                      ) : (
                        <Square size={16} />
                      )
                    ) : layer.type === 'image' || layer.type === 'video' ? (
                      <Images size={16} />
                    ) : layer.type === 'counter' ? (
                      <Timer size={16} />
                    ) : layer.type === 'weather' ? (
                      <CloudSun size={16} />
                    ) : layer.type === 'clock' ? (
                      <Clock size={16} />
                    ) : (
                      <Type size={16} />
                    )}
                    <span>
                      {layer.type === 'data'
                        ? layer.data?.title || 'Data widget'
                        : layer.type === 'stocks'
                          ? layer.stocks?.name || 'Stocks'
                          : layer.type === 'shape'
                            ? layer.shape?.kind === 'circle'
                              ? 'Circle'
                              : 'Rectangle'
                            : layer.type === 'text'
                              ? layer.text || 'Text'
                              : layer.type === 'counter'
                                ? 'Counter'
                                : layer.type === 'weather'
                                  ? layer.weather?.name || 'Weather'
                                  : layer.type === 'clock'
                                    ? 'Clock'
                                    : layer.removedMedia
                                      ? 'Removed media'
                                      : assets.find(
                                          (a) => a.id === layer.assetId,
                                        )?.name ||
                                        (layer.type === 'video'
                                          ? 'Video'
                                          : 'Image')}
                    </span>
                    <small>{slide.layers.length - i}</small>
                  </button>
                </div>
              ))}
            </div>
          </aside>
          <section
            className="canvas-workspace"
            id="editor-canvas-panel"
            aria-label="Slide canvas"
            style={
              { '--canvas-ratio': slide.width / slide.height } as CSSProperties
            }
          >
            <div className="canvas-meta">
              <span>
                {slide.width} x {slide.height}
              </span>
              <span>
                {slide.width > slide.height ? 'LANDSCAPE' : 'PORTRAIT'}
              </span>
            </div>
            <div
              className={`canvas-holder ${slide.width < slide.height ? 'portrait' : ''}`}
            >
              <SlideCanvas
                slide={slide}
                assets={assets}
                selected={selected}
                selectionMode={arrangeMode}
                selectedIds={arrangeIds}
                interactive
                cropMode={
                  cropMode &&
                  (current?.type === 'image' || current?.type === 'video') &&
                  current.fit === 'cover'
                }
                onCrop={(id, crop) =>
                  setSlide((s) => ({
                    ...s,
                    layers: s.layers.map((l) =>
                      l.id === id ? { ...l, ...crop } : l,
                    ),
                  }))
                }
                onSelect={(id, additive) => {
                  if (id && additive) {
                    selectAdditively(id);
                    return;
                  }
                  if (arrangeMode) {
                    if (id) toggleArrange(id);
                    else setArrangeIds([]);
                    return;
                  }
                  if (id !== selected) setCropMode(false);
                  setSelected(id);
                }}
                onDragStart={() => {
                  setPast((p) => [...p.slice(-49), slide]);
                  setFuture([]);
                }}
                onResize={(id, geometry) =>
                  setSlide((s) => ({
                    ...s,
                    layers: s.layers.map((l) =>
                      l.id === id ? { ...l, ...geometry } : l,
                    ),
                  }))
                }
                onMove={(id, x, y) =>
                  setSlide((s) => ({
                    ...s,
                    layers: s.layers.map((l) =>
                      l.id === id ? { ...l, x, y } : l,
                    ),
                  }))
                }
              />
            </div>
            <div className="canvas-bottom">
              <span>
                {arrangeMode
                  ? `${slide.layers.filter((layer) => arrangeIds.includes(layer.id)).length} layers selected`
                  : selected
                    ? 'Layer selected'
                    : 'Canvas selected'}
              </span>
              <span>{dirty ? 'Draft' : 'Saved'}</span>
            </div>
          </section>
          <aside
            className="properties-panel"
            id="editor-properties-panel"
            aria-label="Layer properties"
            tabIndex={-1}
          >
            <header className="property-panel-header">
              <h2>Properties</h2>
              {!arrangeMode && current && (
                <div className="property-heading">
                  <strong>
                    {current.type === 'data'
                      ? current.data?.mode === 'bar' &&
                        current.data.card?.style === 'split' &&
                        current.data.card.rows === 'table'
                        ? 'Table'
                        : dataModes.find((m) => m.mode === current.data?.mode)
                            ?.label || 'Data widget'
                      : current.type === 'stocks'
                        ? 'Stock tracker'
                        : current.type === 'shape'
                          ? 'Shape'
                          : current.type === 'text'
                            ? 'Text'
                            : current.type === 'counter'
                              ? 'Counter widget'
                              : current.type === 'weather'
                                ? 'Weather widget'
                                : current.type === 'clock'
                                  ? 'Clock widget'
                                  : 'Image'}
                  </strong>
                  <IconButton
                    label="Delete layer"
                    disabled={current.lockMode === 'full'}
                    onClick={() => {
                      change({
                        ...slide,
                        layers: slide.layers.filter((l) => l.id !== selected),
                      });
                      setSelected(null);
                    }}
                  >
                    <Trash2 size={17} />
                  </IconButton>
                </div>
              )}
            </header>
            {!arrangeMode && current && (
              <label className="property-lock">
                Layer lock
                <select
                  aria-label="Layer lock"
                  title="Lock everything prevents moving and editing. Lock position still allows content edits."
                  value={current.lockMode || 'none'}
                  onChange={(e) =>
                    patchLayer({
                      lockMode:
                        e.target.value === 'none'
                          ? undefined
                          : (e.target.value as Layer['lockMode']),
                    })
                  }
                >
                  <option value="none">Unlocked</option>
                  <option value="movement">Lock position</option>
                  <option value="full">Lock everything</option>
                </select>
              </label>
            )}
            {arrangeMode ? (
              <LayerArrange
                layers={slide.layers}
                ids={arrangeIds}
                onChange={(layers) => change({ ...slide, layers })}
              />
            ) : current ? (
              <fieldset
                className="layer-properties"
                disabled={current.lockMode === 'full'}
                inert={current.lockMode === 'full'}
              >
                <PropertySection
                  title={
                    current.type === 'image' || current.type === 'video'
                      ? current.type === 'video'
                        ? 'Source video'
                        : 'Source image'
                      : current.type === 'text'
                        ? 'Content'
                        : 'Widget settings'
                  }
                >
                  {current.type === 'text' && (
                    <textarea
                      aria-label="Text content"
                      rows={4}
                      value={current.text}
                      maxLength={4000}
                      onChange={(e) => patchLayer({ text: e.target.value })}
                    />
                  )}
                  {(current.type === 'image' || current.type === 'video') && (
                    <>
                      <div className="property-image-preview">
                        {currentAsset && (
                          <img
                            src={
                              currentAsset.kind === 'video'
                                ? currentAsset.poster?.url
                                : currentAsset.url
                            }
                            alt=""
                          />
                        )}
                        <span>
                          {current.removedMedia
                            ? 'Removed media'
                            : currentAsset?.name ||
                              (current.type === 'video' ? 'Video' : 'Image')}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="property-action"
                        onClick={() => setMedia({ replace: current.id })}
                      >
                        <ImagePlus size={16} />
                        Replace {current.type === 'video' ? 'video' : 'image'}
                      </button>
                    </>
                  )}
                  {current.type === 'data' && current.data && (
                    <DataWidgetOptions
                      layer={current}
                      feeds={feeds}
                      onChange={(data) => patchLayer({ data })}
                    />
                  )}
                  {current.type === 'stocks' && current.stocks && (
                    <>
                      <label>
                        Tracker title
                        <input
                          value={current.stocks.name}
                          maxLength={80}
                          onChange={(event) =>
                            patchLayer({
                              stocks: {
                                ...current.stocks!,
                                name: event.target.value,
                              },
                            })
                          }
                        />
                      </label>
                      <label>
                        Stock symbols
                        <input
                          aria-label="Stock symbols"
                          key={current.id}
                          defaultValue={current.stocks.symbols.join(', ')}
                          maxLength={128}
                          placeholder="WMT, AAPL"
                          onBlur={(event) => {
                            const symbols = [
                              ...new Set(
                                event.target.value
                                  .toUpperCase()
                                  .split(',')
                                  .map((value) => value.trim())
                                  .filter(Boolean),
                              ),
                            ];
                            if (
                              symbols.length &&
                              symbols.length <= 8 &&
                              symbols.every((symbol) =>
                                /^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol),
                              )
                            )
                              patchLayer({
                                stocks: { ...current.stocks!, symbols },
                              });
                            else
                              event.target.value =
                                current.stocks!.symbols.join(', ');
                          }}
                        />
                      </label>
                      <p className="muted">
                        Up to 8 US stock symbols. Quotes refresh every 15
                        minutes during scheduled trading hours. Connect quotes
                        under Settings.
                      </p>
                    </>
                  )}
                  {current.type === 'shape' && current.shape && (
                    <>
                      <label>
                        Shape
                        <select
                          aria-label="Shape"
                          value={current.shape.kind}
                          onChange={(event) =>
                            patchLayer({
                              shape: {
                                ...current.shape!,
                                kind: event.target.value as
                                  | 'circle'
                                  | 'rectangle',
                              },
                            })
                          }
                        >
                          <option value="rectangle">Square / rectangle</option>
                          <option value="circle">Circle</option>
                        </select>
                      </label>
                      <div className="property-field-grid">
                        <label>
                          Fill color
                          <input
                            type="color"
                            value={current.shape.fill}
                            onChange={(event) =>
                              patchLayer({
                                shape: {
                                  ...current.shape!,
                                  fill: event.target.value,
                                },
                              })
                            }
                          />
                        </label>
                        <label>
                          Outline color
                          <input
                            type="color"
                            value={current.shape.outline}
                            onChange={(event) =>
                              patchLayer({
                                shape: {
                                  ...current.shape!,
                                  outline: event.target.value,
                                },
                              })
                            }
                          />
                        </label>
                        <label>
                          Outline width
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={current.shape.outlineWidth}
                            onChange={(event) =>
                              patchLayer({
                                shape: {
                                  ...current.shape!,
                                  outlineWidth: Math.max(
                                    0,
                                    Math.min(100, Number(event.target.value)),
                                  ),
                                },
                              })
                            }
                          />
                        </label>
                        {current.shape.kind === 'rectangle' && (
                          <label>
                            Corner radius
                            <input
                              type="number"
                              min={0}
                              max={1000}
                              value={current.shape.cornerRadius}
                              onChange={(event) =>
                                patchLayer({
                                  shape: {
                                    ...current.shape!,
                                    cornerRadius: Math.max(
                                      0,
                                      Math.min(
                                        1000,
                                        Number(event.target.value),
                                      ),
                                    ),
                                  },
                                })
                              }
                            />
                          </label>
                        )}
                      </div>
                      <label className="property-switch" htmlFor="fill-shape">
                        Fill shape
                        <Switch
                          id="fill-shape"
                          checked={current.shape.fillEnabled !== false}
                          onCheckedChange={(fillEnabled) =>
                            patchLayer({
                              shape: { ...current.shape!, fillEnabled },
                            })
                          }
                        />
                      </label>
                    </>
                  )}
                  {current.type === 'weather' && current.weather && (
                    <>
                      <WeatherOptions
                        key={current.id}
                        config={current.weather}
                        onFitSidebar={() =>
                          patchLayer({
                            x: 84,
                            y: 10,
                            width: 16,
                            height: 80,
                            autoSize: true,
                            align: 'center',
                            verticalAlign: 'middle',
                            weather: {
                              ...current.weather!,
                              layout: 'vertical',
                            },
                          })
                        }
                        onChange={(patch) =>
                          patchLayer({
                            weather: { ...current.weather!, ...patch },
                          })
                        }
                      />
                      <label>
                        Location name
                        <input
                          value={current.weather.name}
                          maxLength={80}
                          onChange={(e) =>
                            patchLayer({
                              weather: {
                                ...current.weather!,
                                name: e.target.value,
                              },
                            })
                          }
                        />
                      </label>
                      <div className="number-grid weather-coordinates">
                        <label>
                          Latitude
                          <input
                            type="number"
                            min={-90}
                            max={90}
                            step="0.0001"
                            value={current.weather.latitude ?? ''}
                            onChange={(e) =>
                              patchLayer({
                                weather: {
                                  ...current.weather!,
                                  latitude:
                                    e.target.value === ''
                                      ? null
                                      : Number(e.target.value),
                                },
                              })
                            }
                          />
                        </label>
                        <label>
                          Longitude
                          <input
                            type="number"
                            min={-180}
                            max={180}
                            step="0.0001"
                            value={current.weather.longitude ?? ''}
                            onChange={(e) =>
                              patchLayer({
                                weather: {
                                  ...current.weather!,
                                  longitude:
                                    e.target.value === ''
                                      ? null
                                      : Number(e.target.value),
                                },
                              })
                            }
                          />
                        </label>
                      </div>
                      <label>
                        Temperature unit
                        <select
                          value={current.weather.unit}
                          onChange={(e) =>
                            patchLayer({
                              weather: {
                                ...current.weather!,
                                unit: e.target.value as 'F' | 'C',
                              },
                            })
                          }
                        >
                          <option value="F">Fahrenheit</option>
                          <option value="C">Celsius</option>
                        </select>
                      </label>
                    </>
                  )}
                  {current.type === 'clock' && (
                    <>
                      <label>
                        Clock format
                        <select
                          value={
                            current.clock?.showSeconds ? 'seconds' : 'minutes'
                          }
                          onChange={(e) =>
                            patchLayer({
                              clock: {
                                ...current.clock,
                                showSeconds: e.target.value === 'seconds',
                              },
                            })
                          }
                        >
                          <option value="minutes">HH:MM</option>
                          <option value="seconds">HH:MM:SS</option>
                        </select>
                      </label>
                      <label
                        className="property-switch"
                        htmlFor="clock-24-hour"
                      >
                        24-hour time
                        <Switch
                          id="clock-24-hour"
                          checked={current.clock?.hour12 === false}
                          onCheckedChange={(enabled) =>
                            patchLayer({
                              clock: {
                                ...current.clock,
                                hour12: !enabled,
                              },
                            })
                          }
                        />
                      </label>
                    </>
                  )}
                  {current.type === 'counter' && current.counter && (
                    <>
                      <label>
                        Target date and time
                        <input
                          type="datetime-local"
                          step="1"
                          value={localDateTime(current.counter.targetAt)}
                          onChange={(e) => {
                            if (
                              e.target.value &&
                              Number.isFinite(
                                new Date(e.target.value).getTime(),
                              )
                            )
                              patchLayer({
                                counter: {
                                  ...current.counter!,
                                  targetAt: new Date(
                                    e.target.value,
                                  ).toISOString(),
                                },
                              });
                          }}
                        />
                      </label>
                      <label>
                        Granularity
                        <select
                          value={current.counter.unit}
                          onChange={(e) =>
                            patchLayer({
                              counter: {
                                ...current.counter!,
                                unit: e.target.value as NonNullable<
                                  Layer['counter']
                                >['unit'],
                              },
                            })
                          }
                        >
                          {['seconds', 'minutes', 'hours', 'days'].map(
                            (unit) => (
                              <option key={unit} value={unit}>
                                {unit[0].toUpperCase() + unit.slice(1)}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                      <div className="property-field-grid">
                        {(['prefix', 'suffix'] as const).map((field) => (
                          <label key={field}>
                            {field === 'prefix' ? 'Prefix' : 'Suffix'}
                            <input
                              type="text"
                              maxLength={500}
                              value={current.counter![field] ?? ''}
                              onChange={(e) =>
                                patchLayer({
                                  counter: {
                                    ...current.counter!,
                                    [field]: e.target.value,
                                  },
                                })
                              }
                            />
                          </label>
                        ))}
                      </div>
                      <label>
                        Goal message (optional)
                        <textarea
                          rows={3}
                          maxLength={500}
                          value={current.counter.goalMessage ?? ''}
                          onChange={(e) =>
                            patchLayer({
                              counter: {
                                ...current.counter!,
                                goalMessage: e.target.value,
                              },
                            })
                          }
                        />
                      </label>
                      <label className="property-switch" htmlFor="counter-unit">
                        Show unit
                        <Switch
                          id="counter-unit"
                          checked={current.counter.showUnit}
                          onCheckedChange={(showUnit) =>
                            patchLayer({
                              counter: { ...current.counter!, showUnit },
                            })
                          }
                        />
                      </label>
                    </>
                  )}
                </PropertySection>
                <PropertySection title="Layout">
                  <div className="number-grid">
                    {(['x', 'y', 'width', 'height'] as const).map((key) => (
                      <label key={key}>
                        {key === 'x' || key === 'y'
                          ? key.toUpperCase()
                          : key === 'width'
                            ? 'Width'
                            : 'Height'}
                        <div className="number-unit">
                          <input
                            type="number"
                            aria-label={`Layer ${key}`}
                            value={Math.round(current[key] * 100) / 100}
                            disabled={
                              current.lockMode === 'movement' &&
                              (key === 'x' || key === 'y')
                            }
                            min={key === 'width' || key === 'height' ? 1 : 0}
                            max={100}
                            step={0.5}
                            onChange={(e) => {
                              if (e.target.value !== '')
                                patchLayer({
                                  [key]: Math.max(
                                    key === 'width' || key === 'height' ? 1 : 0,
                                    Math.min(100, Number(e.target.value)),
                                  ),
                                });
                            }}
                          />
                          <span>%</span>
                        </div>
                      </label>
                    ))}
                  </div>
                  {(current.type === 'image' || current.type === 'video') && (
                    <label
                      className="property-switch"
                      htmlFor="lock-image-aspect"
                    >
                      Lock proportions
                      <Switch
                        id="lock-image-aspect"
                        checked={current.lockAspect !== false}
                        onCheckedChange={(lockAspect) =>
                          patchLayer({ lockAspect })
                        }
                      />
                    </label>
                  )}
                </PropertySection>
                {current.type === 'text' && (
                  <PropertySection title="Live metric in text">
                    <label>
                      Metric source
                      <select
                        aria-label="Text metric"
                        value={
                          current.data
                            ? `${current.data.feedId}|${current.data.field}`
                            : ''
                        }
                        onChange={(event) => {
                          if (!event.target.value) {
                            patchLayer({ data: undefined });
                            return;
                          }
                          const [feedId, field] = event.target.value.split('|');
                          const feed = feeds.find((f) => f.id === feedId)!;
                          const config = {
                            ...newLayer('data').data!,
                            feedId,
                            field,
                          };
                          if (
                            feed.siteId &&
                            feed.applicationId &&
                            feed.sourceKey
                          )
                            config.siteBinding = {
                              applicationId: feed.applicationId,
                              sourceKey: feed.sourceKey,
                            };
                          patchLayer({
                            data: config,
                            text: `${current.text} <${field}>`,
                          });
                        }}
                      >
                        <option value="">No live metric</option>
                        {feeds.flatMap((f) =>
                          f.fields
                            .filter((v) => v.type === 'number')
                            .map((v) => (
                              <option
                                key={`${f.id}|${v.key}`}
                                value={`${f.id}|${v.key}`}
                              >
                                {f.name} · {v.key}
                              </option>
                            )),
                        )}
                      </select>
                    </label>
                    <p className="muted">
                      Place{' '}
                      {current.data
                        ? `<${current.data.field}>`
                        : '<MetricName>'}{' '}
                      anywhere in your sentence. Store sources follow the
                      screen’s assigned store. Missing values display —. Live
                      text and extended formatting require player 0.15.10 or
                      newer.
                    </p>
                    {current.data && (
                      <label>
                        Decimal places
                        <input
                          aria-label="Text metric decimals"
                          type="number"
                          min={0}
                          max={4}
                          value={current.data.decimals}
                          onChange={(e) =>
                            patchLayer({
                              data: {
                                ...current.data!,
                                decimals: Math.max(
                                  0,
                                  Math.min(4, +e.target.value),
                                ),
                              },
                            })
                          }
                        />
                      </label>
                    )}
                  </PropertySection>
                )}
                {current.type === 'data' && (
                  <PropertySection title="Appearance">
                    {current.data?.card?.style !== 'split' && (
                      <label>
                        Text color
                        <input
                          type="color"
                          value={current.color}
                          onChange={(event) =>
                            patchLayer({ color: event.target.value })
                          }
                        />
                      </label>
                    )}
                    <p className="muted">
                      {current.data?.card?.style === 'split' &&
                        'Split header cards use a fixed blue and yellow palette. '}
                      Text and chart scale with the widget. Resize its box to
                      fit your slide.
                    </p>
                  </PropertySection>
                )}
                {current.type !== 'shape' && current.type !== 'data' && (
                  <PropertySection
                    title={
                      current.type === 'video'
                        ? 'Video display'
                        : current.type === 'image'
                          ? 'Image display'
                          : 'Typography'
                    }
                  >
                    {current.type !== 'image' && current.type !== 'video' ? (
                      <>
                        <label>
                          Font family
                          <select
                            value={
                              current.fontId
                                ? `custom:${current.fontId}`
                                : `system:${current.fontFamily || 'Arial'}`
                            }
                            onChange={(event) => {
                              const value = event.target.value;
                              if (value.startsWith('custom:'))
                                patchLayer({
                                  fontId: value.slice('custom:'.length),
                                });
                              else
                                patchLayer({
                                  fontId: undefined,
                                  fontFamily: value.slice('system:'.length),
                                });
                            }}
                          >
                            <optgroup label="Built-in fonts">
                              {systemFonts.map((family) => (
                                <option key={family} value={`system:${family}`}>
                                  {family}
                                </option>
                              ))}
                            </optgroup>
                            {fonts.length > 0 && (
                              <optgroup label="Custom fonts">
                                {fonts.map((font) => (
                                  <option
                                    key={font.id}
                                    value={`custom:${font.id}`}
                                  >
                                    {font.family}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                        </label>
                        <label
                          className="property-switch"
                          htmlFor="auto-size-text"
                        >
                          Auto-size to box
                          <Switch
                            id="auto-size-text"
                            checked={current.autoSize || false}
                            onCheckedChange={(autoSize) =>
                              patchLayer({ autoSize })
                            }
                          />
                        </label>
                        <div className="property-field-grid">
                          <label>
                            Font size
                            <input
                              type="number"
                              value={current.fontSize}
                              disabled={current.autoSize}
                              min={12}
                              max={400}
                              onChange={(e) => {
                                if (e.target.value !== '')
                                  patchLayer({
                                    fontSize: Math.max(
                                      12,
                                      Math.min(400, Number(e.target.value)),
                                    ),
                                  });
                              }}
                            />
                          </label>
                          <label className="property-color-field">
                            Text color
                            <input
                              type="color"
                              value={current.color}
                              onChange={(e) =>
                                patchLayer({ color: e.target.value })
                              }
                            />
                          </label>
                        </div>
                        <div className="property-control-row">
                          <span>Style</span>
                          <fieldset
                            className="format-tools"
                            aria-label="Text style"
                          >
                            <IconButton
                              label="Bold"
                              active={current.bold}
                              onClick={() =>
                                patchLayer({ bold: !current.bold })
                              }
                            >
                              <Bold size={18} />
                            </IconButton>
                            {(['left', 'center', 'right'] as const).map(
                              (align, i) => (
                                <IconButton
                                  key={align}
                                  label={`Align ${align}`}
                                  active={current.align === align}
                                  onClick={() => patchLayer({ align })}
                                >
                                  {i === 0 ? (
                                    <AlignLeft size={18} />
                                  ) : i === 1 ? (
                                    <AlignCenter size={18} />
                                  ) : (
                                    <AlignRight size={18} />
                                  )}
                                </IconButton>
                              ),
                            )}
                          </fieldset>
                        </div>
                        <div className="property-control-row">
                          <span>Vertical</span>
                          <fieldset
                            className="format-tools"
                            aria-label="Vertical alignment"
                          >
                            {(['top', 'middle', 'bottom'] as const).map(
                              (verticalAlign, i) => (
                                <IconButton
                                  key={verticalAlign}
                                  label={`Align ${verticalAlign}`}
                                  active={
                                    (current.verticalAlign || 'top') ===
                                    verticalAlign
                                  }
                                  onClick={() => patchLayer({ verticalAlign })}
                                >
                                  {i === 0 ? (
                                    <AlignVerticalJustifyStart size={18} />
                                  ) : i === 1 ? (
                                    <AlignVerticalJustifyCenter size={18} />
                                  ) : (
                                    <AlignVerticalJustifyEnd size={18} />
                                  )}
                                </IconButton>
                              ),
                            )}
                          </fieldset>
                        </div>
                      </>
                    ) : (
                      <>
                        <label>
                          Image fit
                          <select
                            value={current.fit}
                            onChange={(e) =>
                              patchLayer({
                                fit: e.target.value as Layer['fit'],
                              })
                            }
                          >
                            <option value="cover">Fill frame</option>
                            <option value="contain">Fit image</option>
                          </select>
                        </label>
                        {current.fit === 'cover' && (
                          <details
                            className="property-details"
                            key={current.id}
                          >
                            <summary>Crop adjustments</summary>
                            <div className="crop-controls">
                              <button
                                type="button"
                                className={cropMode ? 'primary' : ''}
                                aria-pressed={cropMode}
                                onClick={() => setCropMode(!cropMode)}
                              >
                                <Crop size={17} />
                                {cropMode ? 'Done cropping' : 'Adjust crop'}
                              </button>
                              <div className="slider-field">
                                <span>Zoom</span>
                                <Slider
                                  aria-label="Crop zoom"
                                  value={[current.cropZoom ?? 1]}
                                  min={1}
                                  max={4}
                                  step={0.05}
                                  onValueChange={(v) =>
                                    patchLayer({
                                      cropZoom: Array.isArray(v) ? v[0] : v,
                                    })
                                  }
                                />
                              </div>
                              <div className="slider-field">
                                <span>Horizontal position</span>
                                <Slider
                                  aria-label="Crop horizontal position"
                                  value={[current.cropX ?? 50]}
                                  min={0}
                                  max={100}
                                  step={1}
                                  onValueChange={(v) =>
                                    patchLayer({
                                      cropX: Array.isArray(v) ? v[0] : v,
                                    })
                                  }
                                />
                              </div>
                              <div className="slider-field">
                                <span>Vertical position</span>
                                <Slider
                                  aria-label="Crop vertical position"
                                  value={[current.cropY ?? 50]}
                                  min={0}
                                  max={100}
                                  step={1}
                                  onValueChange={(v) =>
                                    patchLayer({
                                      cropY: Array.isArray(v) ? v[0] : v,
                                    })
                                  }
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  patchLayer({
                                    cropX: 50,
                                    cropY: 50,
                                    cropZoom: 1,
                                  })
                                }
                              >
                                <Undo2 size={16} />
                                Reset crop
                              </button>
                            </div>
                          </details>
                        )}
                      </>
                    )}
                  </PropertySection>
                )}
                <PropertySection title="Arrange">
                  <div className="format-tools">
                    <IconButton
                      label="Bring forward"
                      disabled={current.lockMode === 'full'}
                      onClick={() => reorder(1)}
                    >
                      <ArrowUp size={18} />
                    </IconButton>
                    <IconButton
                      label="Send backward"
                      disabled={current.lockMode === 'full'}
                      onClick={() => reorder(-1)}
                    >
                      <ArrowDown size={18} />
                    </IconButton>
                    <IconButton
                      label="Duplicate layer"
                      disabled={current.lockMode === 'full'}
                      onClick={() => {
                        const layer = { ...current, id: uuid() };
                        change({ ...slide, layers: [...slide.layers, layer] });
                        setSelected(layer.id);
                      }}
                    >
                      <Copy size={18} />
                    </IconButton>
                  </div>
                </PropertySection>
              </fieldset>
            ) : (
              <p className="property-empty">
                Select a layer to edit its properties.
              </p>
            )}
          </aside>
        </div>
        <Modal
          title={
            media && typeof media === 'object'
              ? `Replace ${slide.layers.find((layer) => layer.id === media.replace)?.type === 'video' ? 'video' : 'image'}`
              : 'Add media'
          }
          description="Choose an image or video from your media library."
          open={media !== null}
          onClose={() => setMedia(null)}
          wide
        >
          <MediaLibrary
            assets={assets}
            folders={folders}
            onRefresh={onRefresh}
            onUpload={onUpload}
            uploading={uploading}
            shareWithSlideId={slide.id}
            onPick={(asset) => chooseImage(asset.id)}
          />
        </Modal>
        <Modal
          title="Save changes before leaving?"
          destructive
          description="Save this slide, discard the changes, or keep editing."
          open={navigation.confirmOpen}
          onClose={() => {
            if (!busy) navigation.cancel();
          }}
        >
          {error && (
            <p role="alert" className="inline-error">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <button disabled={busy} onClick={navigation.cancel}>
              Keep editing
            </button>
            <button
              disabled={busy}
              className="danger"
              onClick={navigation.leave}
            >
              Discard changes
            </button>
            <button
              className="primary"
              disabled={busy || !slide.name.trim() || (!slide.id && !dirty)}
              onClick={() => {
                void save().then((ok) => {
                  if (ok) navigation.leave();
                });
              }}
            >
              <Save size={16} />
              Save and continue
            </button>
          </div>
        </Modal>
      </DialogContent>
    </Dialog>
  );
}

type PlaylistShareChange = {
  kind: 'slide' | 'asset' | 'playlist';
  id: string;
  name: string;
  target: { userId: string; groupId: string };
  targetLabel: string;
  canShare: boolean;
};

const sequenceDragType = 'application/x-openframe-sequence';
const pickerDragType = 'application/x-openframe-picker-slide';
// 75 → "1:15", 3725 → "1:02:05".
function formatRunTime(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${rest}` : `${m}:${rest}`;
}
function PlaylistEditor({
  initial,
  slides,
  folders,
  assets,
  groups,
  isAdmin,
  homeGroupId,
  masterName,
  onClose,
  onSave,
  onSharePlan,
  onShare,
  onPublish,
  onPreview,
  screenCount = 0,
}: {
  screenCount?: number;
  initial: Playlist;
  slides: Slide[];
  folders: NonNullable<Library['slideFolders']>;
  assets: Asset[];
  groups: NonNullable<Library['groups']>;
  isAdmin: boolean;
  homeGroupId?: string;
  masterName?: string;
  onClose: () => void;
  onSave: (p: Playlist) => Promise<Playlist>;
  onSharePlan: (p: Playlist) => Promise<PlaylistShareChange[]>;
  onShare: (
    id: string,
    changes: Pick<PlaylistShareChange, 'kind' | 'id' | 'target'>[],
  ) => Promise<unknown>;
  onPublish: (p: Playlist) => Promise<Playlist>;
  onPreview: (id: string, version?: 'draft' | 'published') => void;
}) {
  const [p, setP] = useState<Playlist>(structuredClone(initial));
  const [duplicateSlide, setDuplicateSlide] = useState<Slide | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [scheduleNow, setScheduleNow] = useState(Date.now);
  const hasSchedule = p.items.some(
    (item) =>
      item.scheduleEnabled !== false && (item.startsAt || item.expiresAt),
  );
  useEffect(() => {
    if (!hasSchedule) return;
    setScheduleNow(Date.now());
    const timer = setInterval(() => setScheduleNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasSchedule]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [shareChanges, setShareChanges] = useState<
    PlaylistShareChange[] | null
  >(null);
  const [selectedShares, setSelectedShares] = useState<Set<string>>(new Set());
  const [pendingAction, setPendingAction] = useState({
    publish: false,
    preview: false,
  });
  const [pickerFilter, setPickerFilter] = useState<LibraryFilter>({
    ...clearLibraryFilter,
  });
  const [pickerTag, setPickerTag] = useState('');
  const [pickerFolder, setPickerFolder] = useState('');
  const [pickerSort, setPickerSort] = useState('name');
  const pickerFolders = [
    ...new Set(slides.map((s) => s.folderId).filter(Boolean)),
  ];
  const pickerSlides = slides
    .filter(
      (s) =>
        matchesLibraryFilter(s, pickerFilter, groups, '') &&
        (!pickerTag || s.tags?.includes(pickerTag)) &&
        (!pickerFolder || s.folderId === pickerFolder),
    )
    .sort((a, b) =>
      pickerSort === 'updated'
        ? Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || '')
        : a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
  const scheduleTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const activeDuration = playlistDuration({
    ...p,
    items: p.items.filter(
      (item) => playlistItemStatus(item, scheduleNow).state === 'active',
    ),
  });
  const [tab, setTab] = useState('sequence');
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const dirty = JSON.stringify(p) !== saved;
  const navigation = useUnsavedNavigation(dirty, onClose);
  function shareKey(change: PlaylistShareChange) {
    return `${change.kind}:${change.id}:${change.target.userId}:${change.target.groupId}`;
  }
  async function action(
    publish = false,
    preview = false,
    acceptedChanges?: PlaylistShareChange[],
  ) {
    setBusy(true);
    setError('');
    try {
      if (acceptedChanges) {
        await onShare(
          p.id,
          acceptedChanges
            .filter((change) => selectedShares.has(shareKey(change)))
            .map(({ kind, id, target }) => ({ kind, id, target })),
        );
        setShareChanges(null);
      } else {
        const changes = await onSharePlan(p);
        if (changes.length) {
          setShareChanges(changes);
          setSelectedShares(
            new Set(changes.filter((change) => change.canShare).map(shareKey)),
          );
          setPendingAction({ publish, preview });
          return false;
        }
      }
      const result = await (publish ? onPublish(p) : onSave(p));
      setP(result);
      setSaved(JSON.stringify(result));
      setMessage(
        publish
          ? 'Published. Screens will download this version on their next sync.'
          : 'Playlist saved.',
      );
      if (preview) onPreview(result.id);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  // Drag a row onto another row to put it in that position.
  function moveTo(from: number, to: number) {
    if (!Number.isInteger(from) || from === to) return;
    if (from < 0 || from >= p.items.length) return;
    const items = [...p.items];
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    setP({
      ...p,
      items,
      ...(p.fork ? { fork: { ...p.fork, order: 'custom' } } : {}),
    });
  }
  function move(index: number, offset: number) {
    const items = [...p.items];
    const to = index + offset;
    if (to < 0 || to >= items.length) return;
    [items[index], items[to]] = [items[to], items[index]];
    setP({
      ...p,
      items,
      ...(p.fork ? { fork: { ...p.fork, order: 'custom' } } : {}),
    });
  }
  function addSlide(slide: Slide, confirmed = false) {
    if (!confirmed && p.items.some((item) => item.slideId === slide.id)) {
      setDuplicateSlide(slide);
      return;
    }
    setP((current) => ({
      ...current,
      items: [
        ...current.items,
        {
          id: uuid(),
          slideId: slide.id,
          duration: 10,
          ...(current.fork
            ? {
                afterEntryId:
                  [...current.items]
                    .reverse()
                    .find((item) => item.sourceEntryId)?.sourceEntryId || null,
              }
            : {}),
        },
      ],
    }));
    setMessage(`Added ${slide.name}`);
    setDuplicateSlide(null);
  }
  return (
    <>
      <Modal
        title="Edit playlist"
        description="Arrange slides and set their duration."
        open
        onClose={() => {
          if (!busy) navigation.requestLeave();
        }}
        wide
        className="playlist-editor-modal"
        footer={
          <>
            <div className="dialog-actions">
              <InsertMenu
                label="Preview"
                icon={<Play size={16} />}
                disabled={busy || (!p.items.length && !p.publishedAt)}
                items={[
                  ...(p.items.length
                    ? [
                        {
                          label: 'Save draft and preview',
                          name: 'Save draft and preview',
                          icon: <Play size={16} />,
                          onSelect: () => void action(false, true),
                        },
                      ]
                    : []),
                  ...(p.publishedAt
                    ? [
                        {
                          label: 'Preview published',
                          name: 'Preview published',
                          icon: <Play size={16} />,
                          onSelect: () => onPreview(p.id, 'published'),
                        },
                      ]
                    : []),
                ]}
              />
              <button
                disabled={busy || !p.name.trim()}
                onClick={() => action()}
              >
                <Save size={16} />
                Save draft
              </button>
              <button
                className="primary"
                disabled={
                  busy ||
                  !p.items.some((item) => !item.skipped) ||
                  !p.name.trim()
                }
                onClick={() => action(true)}
              >
                <Check size={17} />
                Publish<span className="publish-noun"> playlist</span>
              </button>
            </div>
          </>
        }
      >
        <div className="playlist-fields" inert={busy}>
          <output className="publication-summary">
            <strong>
              {p.publicationState === 'changes' || (p.publishedAt && dirty)
                ? 'Unpublished changes'
                : p.publishedAt
                  ? 'Published'
                  : 'Draft'}
            </strong>
            <span>
              {p.publishedAt
                ? `Last published ${formatCentral(p.publishedAt)}. Save draft keeps playlist edits off screens until you publish.`
                : 'Publish when ready, then assign this playlist to a screen.'}
            </span>
            <span className="publication-facts">
              {formatRunTime(playlistDuration(p))} run time ·{' '}
              {screenCount
                ? `playing on ${screenCount} ${screenCount === 1 ? 'screen' : 'screens'}`
                : 'not on any screen yet'}
            </span>
          </output>
          <label>
            Playlist name
            <input
              value={p.name}
              maxLength={100}
              onChange={(e) => setP({ ...p, name: e.target.value })}
            />
          </label>
          {!p.id && (
            <label>
              Managing group
              <select
                aria-label="Playlist managing group"
                value={p.managingGroupId || ''}
                onChange={(event) =>
                  setP({ ...p, managingGroupId: event.target.value || null })
                }
              >
                <option value="">Personal (only you)</option>
                {orderedTree(groups)
                  .filter(
                    ({ item }) =>
                      isAdmin || item.directMember || item.id === homeGroupId,
                  )
                  .map(({ item, depth }) => (
                    <option key={item.id} value={item.id}>
                      {indentedName(item.name, depth)}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {p.fork && (
            <section className="fork-settings">
              <strong>Linked to {masterName || 'master playlist'}</strong>
              <p>
                Master publication updates are automatic. Added slides and
                overrides stay in this fork. Inherited slides and schedules stay
                managed upstream.
              </p>
              <div className="fork-controls">
                <label>
                  Order
                  <select
                    aria-label="Fork order"
                    value={p.fork.order}
                    onChange={(event) =>
                      setP({
                        ...p,
                        fork: {
                          ...p.fork!,
                          order: event.target.value as 'master' | 'custom',
                        },
                      })
                    }
                  >
                    <option value="master">Follow master order</option>
                    <option value="custom">Custom order</option>
                  </select>
                </label>
                <label>
                  Playback speed
                  <input
                    aria-label="Fork playback speed"
                    type="number"
                    min={0.1}
                    max={10}
                    step={0.1}
                    value={p.fork.speed}
                    onChange={(event) =>
                      setP({
                        ...p,
                        fork: {
                          ...p.fork!,
                          speed: Math.max(
                            0.1,
                            Math.min(10, Number(event.target.value) || 1),
                          ),
                        },
                      })
                    }
                  />
                </label>
              </div>
              <p>
                1× uses the original timing; 2× plays twice as fast. New master
                slides are appended when using custom order. Skip a slide to
                leave it out of this fork while keeping it in the master. Turn
                Skip off to restore it.
              </p>
            </section>
          )}
          <Tabs
            className="playlist-pane-tabs"
            value={tab}
            onValueChange={(v) => setTab(String(v))}
          >
            <TabsList variant="line">
              <TabsTrigger value="sequence">
                Sequence ({p.items.length})
              </TabsTrigger>
              <TabsTrigger value="library">Add slides</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="playlist-transition">
            <label>
              Transition
              <select
                aria-label="Transition"
                value={p.transition?.type || 'cut'}
                onChange={(e) =>
                  setP({
                    ...p,
                    transition: {
                      durationMs: p.transition?.durationMs ?? 500,
                      type: e.target.value as NonNullable<
                        Playlist['transition']
                      >['type'],
                    },
                  })
                }
              >
                <option value="cut">Cut</option>
                <option value="fade">Fade</option>
                <option value="slide-left">Slide left</option>
                <option value="slide-right">Slide right</option>
              </select>
            </label>
            {p.transition && p.transition.type !== 'cut' && (
              <label>
                <span className="transition-duration-label">
                  Duration{' '}
                  <output>
                    {(p.transition.durationMs / 1000).toFixed(1)} s
                  </output>
                </span>
                <input
                  aria-label="Transition duration"
                  type="range"
                  min={200}
                  max={2000}
                  step={100}
                  value={p.transition.durationMs}
                  aria-valuetext={`${(p.transition.durationMs / 1000).toFixed(1)} seconds`}
                  onChange={(e) =>
                    setP({
                      ...p,
                      transition: {
                        ...p.transition!,
                        durationMs: Number(e.target.value),
                      },
                    })
                  }
                />
              </label>
            )}
          </div>
          {hasSchedule && (
            <details className="playlist-schedule">
              <summary>Schedule calendar</summary>
              <ScheduleCalendar
                now={scheduleNow}
                rows={p.items
                  .map((item, index) => ({ item, index }))
                  .filter(
                    ({ item }) =>
                      item.scheduleEnabled !== false &&
                      (item.startsAt || item.expiresAt),
                  )
                  .map(({ item, index }) => ({
                    key: item.id || `${item.slideId}-${index}`,
                    name: `${index + 1}. ${slides.find((s) => s.id === item.slideId)?.name || 'Slide'}`,
                    startsAt: item.startsAt,
                    expiresAt: item.expiresAt,
                  }))}
              />
            </details>
          )}
          <div className="playlist-panes">
            <div
              className={`sequence${tab !== 'sequence' ? ' is-hidden-tab' : ''}${dropActive ? ' is-drop-target' : ''}`}
              onDragOver={(event) => {
                if (
                  event.dataTransfer.types.includes(sequenceDragType) ||
                  event.dataTransfer.types.includes(pickerDragType)
                ) {
                  event.preventDefault();
                  setDropActive(true);
                }
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node))
                  setDropActive(false);
              }}
              onDrop={(event) => {
                setDropActive(false);
                const slideId = event.dataTransfer.getData(pickerDragType);
                const slide = slides.find((item) => item.id === slideId);
                if (slide) {
                  event.preventDefault();
                  addSlide(slide);
                }
              }}
            >
              {p.items.length ? (
                p.items.map((item, index) => {
                  const slide = slides.find((s) => s.id === item.slideId);
                  const availability = playlistItemStatus(item, scheduleNow);
                  const statusDate = availability.at
                    ? new Date(availability.at)
                    : null;
                  const statusLabel = item.skipped
                    ? 'Skipped in this fork'
                    : availability.state === 'active'
                      ? 'Active'
                      : availability.state === 'invalid'
                        ? 'Check schedule'
                        : `${availability.state === 'scheduled' ? 'Starts' : 'Deactivated'} ${statusDate!.toLocaleString(
                            [],
                            {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            },
                          )}`;
                  return (
                    <div
                      className={`sequence-row${item.skipped ? ' is-skipped' : ''}${dragIndex === index ? ' is-dragging' : ''}`}
                      key={`${index}-${item.slideId}`}
                      draggable
                      onDragStart={(event) => {
                        if (
                          (event.target as HTMLElement).closest(
                            'input, select, button, [role="switch"]',
                          )
                        ) {
                          event.preventDefault();
                          return;
                        }
                        event.dataTransfer.setData(
                          sequenceDragType,
                          String(index),
                        );
                        event.dataTransfer.effectAllowed = 'move';
                        setDragIndex(index);
                      }}
                      onDragEnd={() => setDragIndex(null)}
                      onDragOver={(event) => {
                        if (event.dataTransfer.types.includes(sequenceDragType))
                          event.preventDefault();
                      }}
                      onDrop={(event) => {
                        const from = Number(
                          event.dataTransfer.getData(sequenceDragType),
                        );
                        if (
                          !event.dataTransfer.types.includes(sequenceDragType)
                        )
                          return;
                        event.preventDefault();
                        event.stopPropagation();
                        setDragIndex(null);
                        setDropActive(false);
                        moveTo(from, index);
                      }}
                    >
                      <span className="sequence-grip" aria-hidden="true">
                        <GripVertical size={16} />
                      </span>
                      <span className="sequence-number">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div className="sequence-thumb">
                        {slide && <SlideCanvas slide={slide} assets={assets} />}
                      </div>
                      <div className="sequence-details">
                        <strong>{slide?.name || 'Missing slide'}</strong>
                        {p.fork && (
                          <span className="inherited-entry-label">
                            {item.sourceEntryId
                              ? 'From master'
                              : 'Added locally'}
                          </span>
                        )}
                        <span
                          className={`sequence-status ${item.skipped ? 'skipped' : availability.state}`}
                          title={statusDate?.toString()}
                        >
                          {item.skipped ? (
                            <SkipForward size={13} aria-hidden="true" />
                          ) : availability.state === 'active' ? (
                            <CheckCircle2 size={13} aria-hidden="true" />
                          ) : availability.state === 'scheduled' ? (
                            <Clock size={13} aria-hidden="true" />
                          ) : (
                            <Circle size={13} aria-hidden="true" />
                          )}
                          <span>{statusLabel}</span>
                        </span>
                      </div>
                      <div className="sequence-controls">
                        {p.fork && (
                          <div className="sequence-toggle">
                            <span>Skip</span>
                            <Switch
                              id={`skip-${index}`}
                              aria-label={`Skip slide ${index + 1}`}
                              checked={!!item.skipped}
                              onCheckedChange={(skipped) =>
                                setP({
                                  ...p,
                                  items: p.items.map((entry, position) =>
                                    position === index
                                      ? { ...entry, skipped }
                                      : entry,
                                  ),
                                })
                              }
                            />
                          </div>
                        )}
                        <label
                          className="sequence-toggle"
                          htmlFor={`schedule-${index}`}
                        >
                          Schedule
                          <Switch
                            id={`schedule-${index}`}
                            aria-label={`Schedule slide ${index + 1}`}
                            disabled={!!item.sourceEntryId}
                            checked={
                              item.scheduleEnabled ??
                              Boolean(item.startsAt || item.expiresAt)
                            }
                            onCheckedChange={(scheduleEnabled) =>
                              setP({
                                ...p,
                                items: p.items.map((entry, i) =>
                                  i === index
                                    ? { ...entry, scheduleEnabled }
                                    : entry,
                                ),
                              })
                            }
                          />
                        </label>
                        <label className="duration-input">
                          <input
                            aria-label={`Duration for slide ${index + 1}`}
                            type="number"
                            min={2}
                            max={3600}
                            value={item.duration}
                            onChange={(e) =>
                              setP({
                                ...p,
                                items: p.items.map((v, i) =>
                                  i === index
                                    ? {
                                        ...v,
                                        ...(v.sourceEntryId
                                          ? { durationOverride: true }
                                          : {}),
                                        duration: Math.max(
                                          2,
                                          Math.min(
                                            3600,
                                            Number(e.target.value),
                                          ),
                                        ),
                                      }
                                    : v,
                                ),
                              })
                            }
                          />
                          <span>sec</span>
                        </label>
                        {item.sourceEntryId && item.durationOverride && (
                          <IconButton
                            label={`Reset duration for slide ${index + 1} to master`}
                            onClick={() =>
                              setP({
                                ...p,
                                items: p.items.map((entry, i) =>
                                  i === index
                                    ? {
                                        ...entry,
                                        durationOverride: false,
                                        duration:
                                          entry.masterDuration ||
                                          entry.duration,
                                      }
                                    : entry,
                                ),
                              })
                            }
                          >
                            <Undo2 size={16} />
                          </IconButton>
                        )}
                        <div className="row-actions">
                          <IconButton
                            label={`Move slide ${index + 1} up`}
                            disabled={!index}
                            onClick={() => move(index, -1)}
                          >
                            <ArrowUp size={16} />
                          </IconButton>
                          <IconButton
                            label={`Move slide ${index + 1} down`}
                            disabled={index === p.items.length - 1}
                            onClick={() => move(index, 1)}
                          >
                            <ArrowDown size={16} />
                          </IconButton>
                          <IconButton
                            label={`Remove slide ${index + 1}`}
                            disabled={!!item.sourceEntryId}
                            onClick={() =>
                              setP({
                                ...p,
                                items: p.items.filter((_, i) => i !== index),
                              })
                            }
                          >
                            <X size={16} />
                          </IconButton>
                        </div>
                      </div>
                      {(item.scheduleEnabled ??
                        Boolean(item.startsAt || item.expiresAt)) && (
                        <div className="sequence-schedule">
                          {(['startsAt', 'expiresAt'] as const).map((field) => (
                            <label key={field}>
                              {field === 'startsAt'
                                ? 'Starts at'
                                : 'Expires at'}
                              <input
                                type="datetime-local"
                                disabled={!!item.sourceEntryId}
                                step="1"
                                aria-label={`${field === 'startsAt' ? 'Starts at' : 'Expires at'} for slide ${index + 1}`}
                                value={
                                  item[field] ? localDateTime(item[field]) : ''
                                }
                                onChange={(e) => {
                                  const value = e.target.value;
                                  if (
                                    value &&
                                    !Number.isFinite(new Date(value).getTime())
                                  )
                                    return;
                                  setP({
                                    ...p,
                                    items: p.items.map((entry, i) =>
                                      i === index
                                        ? {
                                            ...entry,
                                            [field]: value
                                              ? new Date(value).toISOString()
                                              : null,
                                          }
                                        : entry,
                                    ),
                                  });
                                }}
                              />
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="small-empty">
                  <ListVideo size={28} />
                  <p>No slides in this playlist.</p>
                  <button onClick={() => setTab('library')}>
                    <Plus size={16} />
                    Add slides
                  </button>
                </div>
              )}
            </div>
            <div
              className={`playlist-picker${tab !== 'library' ? ' is-hidden-tab' : ''}`}
            >
              <LibraryFilters
                filter={pickerFilter}
                onChange={setPickerFilter}
                groups={groups}
                statuses={[]}
                shown={pickerSlides.length}
                total={slides.length}
                noun="Slides"
                additionalActive={Number(!!pickerFolder) + Number(!!pickerTag)}
                onReset={() => {
                  setPickerFolder('');
                  setPickerTag('');
                }}
                filterControls={
                  <>
                    <label>
                      Folder
                      <select
                        aria-label="Picker folder"
                        value={pickerFolder}
                        onChange={(e) => setPickerFolder(e.target.value)}
                      >
                        <option value="">All folders</option>
                        {pickerFolders.map((id) => (
                          <option key={id} value={id || undefined}>
                            {folders.find((folder) => folder.id === id)?.name ||
                              'Unavailable folder'}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Tags
                      <select
                        aria-label="Picker tag"
                        value={pickerTag}
                        onChange={(e) => setPickerTag(e.target.value)}
                      >
                        <option value="">All tags</option>
                        {[...new Set(slides.flatMap((s) => s.tags || []))]
                          .sort()
                          .map((tag) => (
                            <option key={tag}>{tag}</option>
                          ))}
                      </select>
                    </label>
                  </>
                }
              >
                <label className="slide-sort-control">
                  Sort slides
                  <select
                    aria-label="Picker sort"
                    value={pickerSort}
                    onChange={(e) => setPickerSort(e.target.value)}
                  >
                    <option value="name">Name</option>
                    <option value="updated">Recently updated</option>
                  </select>
                </label>
              </LibraryFilters>
              <div className="add-slide-grid">
                {pickerSlides.map((s) => {
                  const count = p.items.filter(
                    (item) => item.slideId === s.id,
                  ).length;
                  return (
                    <button
                      key={s.id}
                      data-slide-id={s.id}
                      type="button"
                      data-added={count > 0}
                      aria-label={
                        count
                          ? `Add another copy of ${s.name}`
                          : `Add ${s.name}`
                      }
                      aria-haspopup={count ? 'dialog' : undefined}
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData(pickerDragType, s.id);
                        event.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => addSlide(s)}
                    >
                      <SlideCanvas slide={s} assets={assets} />
                      <span>
                        <span className="add-slide-info">
                          <strong>{s.name}</strong>
                          <span
                            className={`add-slide-status ${count ? 'added' : ''}`}
                          >
                            {count ? (
                              <>
                                <CheckCircle2 size={13} aria-hidden="true" />
                                In playlist{count > 1 ? ` (${count})` : ''}
                              </>
                            ) : (
                              'Not added'
                            )}
                          </span>
                        </span>
                        <Plus size={16} aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
                {!slides.length && <p>Create a slide first.</p>}
                {!!slides.length && !pickerSlides.length && (
                  <p>No slides match. Clear filters or try another name.</p>
                )}
              </div>
            </div>
          </div>
          {p.items.length > 0 && (
            <div className="playlist-total">
              <span>
                {p.items.filter((item) => !item.skipped).length} slides
                {p.items.some((item) => item.skipped)
                  ? ` · ${p.items.filter((item) => item.skipped).length} skipped`
                  : ''}
              </span>
              <strong>
                {activeDuration} seconds playing now · {playlistDuration(p)}{' '}
                seconds across all entries
              </strong>
              {hasSchedule && (
                <span>
                  Schedule times use {scheduleTimezone}. Inactive entries are
                  excluded from the current loop.
                </span>
              )}
            </div>
          )}
          {p.items.length > 0 && p.items.every((item) => item.skipped) && (
            <p className="field-help">
              Turn off Skip for at least one slide before publishing.
            </p>
          )}
        </div>
        {error && (
          <div className="inline-error" role="alert">
            {error}
          </div>
        )}
        {message && <output className="success-message">{message}</output>}
      </Modal>
      <Modal
        title="Add this slide again?"
        description={`"${duplicateSlide?.name || ''}" is already in this playlist. Add another entry?`}
        destructive
        open={!!duplicateSlide}
        onClose={() => setDuplicateSlide(null)}
      >
        <div className="dialog-actions">
          <button onClick={() => setDuplicateSlide(null)}>Cancel</button>
          <button
            className="primary"
            onClick={() => {
              if (duplicateSlide) addSlide(duplicateSlide, true);
            }}
          >
            <Copy size={16} />
            Add another copy
          </button>
        </div>
      </Modal>
      <Modal
        title="Share referenced content?"
        description="These slides and media need access for the playlist owner and its recipients. All listed changes are required to continue."
        open={shareChanges !== null}
        onClose={() => !busy && setShareChanges(null)}
      >
        <div className="playlist-share-changes">
          {shareChanges?.map((change) => {
            const key = shareKey(change);
            return (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={selectedShares.has(key)}
                  disabled={!change.canShare || busy}
                  onChange={(event) =>
                    setSelectedShares((current) => {
                      const next = new Set(current);
                      if (event.target.checked) next.add(key);
                      else next.delete(key);
                      return next;
                    })
                  }
                />
                <span>
                  Share <strong>{change.name}</strong> ({change.kind}) with{' '}
                  <strong>{change.targetLabel}</strong>
                  {!change.canShare && ' — only its owner can share this item'}
                </span>
              </label>
            );
          })}
        </div>
        <div className="dialog-actions">
          <button disabled={busy} onClick={() => setShareChanges(null)}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={
              busy ||
              shareChanges?.some(
                (change) =>
                  !change.canShare || !selectedShares.has(shareKey(change)),
              )
            }
            onClick={() =>
              void action(
                pendingAction.publish,
                pendingAction.preview,
                shareChanges || [],
              )
            }
          >
            {busy ? 'Sharing…' : 'Accept'}
          </button>
        </div>
      </Modal>
      <Modal
        title="Save playlist before leaving?"
        destructive
        description="Save the draft, discard changes, or keep editing."
        open={navigation.confirmOpen}
        onClose={() => {
          if (!busy) navigation.cancel();
        }}
      >
        {error && (
          <p role="alert" className="inline-error">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button disabled={busy} onClick={navigation.cancel}>
            Keep editing
          </button>
          <button disabled={busy} className="danger" onClick={navigation.leave}>
            Discard
          </button>
          <button
            className="primary"
            disabled={busy || !p.name.trim()}
            onClick={() => {
              void action().then((ok) => {
                if (ok) navigation.leave();
              });
            }}
          >
            <Save size={16} />
            Save and continue
          </button>
        </div>
      </Modal>
    </>
  );
}
