import type { MediaUploadBatch } from './media-uploads';
import { orderedTree, isWithin, indentedName } from './hierarchy';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { IconButton as Tool } from './components/ui/icon-button';
import { matchesLibraryFilter, LibraryFilters } from './library-filters';
import './media-library.css';
import {
  Folder,
  FolderPlus,
  Images,
  Upload,
  Grid2X2,
  Grid3X3,
  Square,
  List,
  Pencil,
  Trash2,
  Users,
  FolderInput,
  Tags,
  X,
  Check,
  ChevronDown,
  ChevronRight,
  UploadCloud,
} from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { api, type Asset, type MediaFolder } from './types';
import { visibleMedia, parseTags } from './media-utils.mjs';
import { TagInput } from './tag-input';
import { ItemMenu } from './components/ui/item-menu';
import { toast } from './toast';

type FormMode = 'folder' | 'rename-folder' | 'asset' | 'move' | 'tags' | null;
// "Coffee menu.png" → "Coffee menu"; the type goes in the details line.
function baseName(name: string) {
  return name.replace(/\.[a-z0-9]{2,5}$/i, '') || name;
}
function fileType(name: string) {
  const match = /\.([a-z0-9]{2,5})$/i.exec(name);
  return match ? `${match[1].toUpperCase()} · ` : '';
}
export function MediaLibrary({
  assets: allAssets,
  groups = [],
  sites,
  siteValue = '',
  onSiteChange,
  siteAssetIds,
  isAdmin = false,
  folders,
  onRefresh,
  onUpload,
  uploading = false,
  onPick,
  onManageAccess,
  shareWithSlideId,
  slides = [],
  onOpenSlide,
}: {
  assets: Asset[];
  groups?: NonNullable<import('./types').Library['groups']>;
  sites?: import('./types').Site[];
  siteValue?: string;
  onSiteChange?: (value: string) => void;
  siteAssetIds?: Set<string>;
  isAdmin?: boolean;
  folders: MediaFolder[];
  onRefresh: () => Promise<void>;
  onUpload: MediaUploadBatch;
  uploading?: boolean;
  onPick?: (asset: Asset) => void;
  onManageAccess?: (asset: Asset) => void;
  shareWithSlideId?: string;
  slides?: { id: string; name: string; layers?: { assetId?: string }[] }[];
  onOpenSlide?: (id: string) => void;
}) {
  // How many slides use each asset, for the card line and delete warning.
  const usage = new Map<string, number>();
  for (const slide of slides) {
    const ids = new Set(
      (slide.layers || []).map((layer) => layer.assetId).filter(Boolean),
    );
    for (const id of ids) usage.set(id!, (usage.get(id!) || 0) + 1);
  }
  // Pictures created by a PowerPoint import belong to their slide. Only the
  // admin-only "Imported images" folder lists them.
  const importedAssets = allAssets.filter((a) => a.hidden);
  const libraryAssets = allAssets.filter((a) => !a.hidden);
  const [draggedAssets, setDraggedAssets] = useState<string[]>([]);
  const [fileDrag, setFileDrag] = useState(false);
  const [draggedFolder, setDraggedFolder] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const routeParam = useCallback(
    (key: string, fallback = '') =>
      !onPick
        ? new URLSearchParams(location.search).get(key) || fallback
        : fallback,
    [onPick],
  );
  const [folder, setFolder] = useState(() => routeParam('folder', 'all'));
  const importedView = folder === 'imported' && isAdmin && !onPick;
  const assets = importedView ? importedAssets : libraryAssets;
  const [search, setSearch] = useState(() => routeParam('q'));
  const [group, setGroup] = useState(() => routeParam('group'));
  const [mediaType, setMediaType] = useState(() => routeParam('type'));
  const [tag, setTag] = useState(() => routeParam('tag'));
  const [sort, setSort] = useState(() => routeParam('sort', 'newest'));
  const readLayout = useCallback(() => {
    const saved = routeParam('layout', 'medium');
    return ['list', 'small', 'medium', 'large'].includes(saved)
      ? saved
      : 'medium';
  }, [routeParam]);
  const [display, setDisplay] = useState(readLayout);
  const [foldersOpen, setFoldersOpen] = useState(false);
  useEffect(() => {
    if (onPick) return;
    const params = new URLSearchParams();
    for (const [key, value, fallback] of [
      ['folder', folder, 'all'],
      ['q', search, ''],
      ['tag', tag, ''],
      ['group', group, ''],
      ['type', mediaType, ''],
      ['sort', sort, 'newest'],
      ['layout', display, 'medium'],
    ])
      if (value !== fallback) params.set(key, value);
    const route = '/dashboard/media' + (params.size ? `?${params}` : '');
    history.replaceState(history.state, '', route);
    try {
      sessionStorage.setItem('openframe.media.route', route);
    } catch {
      /* Storage is optional. */
    }
  }, [folder, search, tag, group, mediaType, sort, display, onPick]);
  useEffect(() => {
    if (onPick) return;
    function restore() {
      if (location.pathname !== '/dashboard/media') return;
      setFolder(routeParam('folder', 'all'));
      setSearch(routeParam('q'));
      setTag(routeParam('tag'));
      setGroup(routeParam('group'));
      setMediaType(routeParam('type'));
      setSort(routeParam('sort', 'newest'));
      setDisplay(readLayout());
      setSelected(new Set());
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [onPick, routeParam, readLayout]);
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(
    new Set(),
  );
  const folderNavigationId = useId();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<FormMode>(null);
  const [activeAsset, setActiveAsset] = useState<Asset | null>(null);
  const [name, setName] = useState('');
  const [tags, setTags] = useState('');
  const [tagAction, setTagAction] = useState('add');
  const [destination, setDestination] = useState('');
  const [parentDestination, setParentDestination] = useState('');
  const [deleting, setDeleting] = useState<'assets' | 'folder' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [shareUpload, setShareUpload] = useState(false);
  const [videoProfile, setVideoProfile] = useState<
    'economy' | 'quality' | 'uhd'
  >('economy');
  const uploadInput = useRef<HTMLInputElement>(null);
  const filtered = visibleMedia(
    assets.filter(
      (asset) =>
        (!siteAssetIds || siteAssetIds.has(asset.id)) &&
        matchesLibraryFilter(
          {
            ...asset,
            groupIds: asset.accessTags
              ?.filter((tag) => tag.type === 'group')
              .map((tag) => tag.id),
          },
          { query: '', group, status: mediaType },
          groups,
          asset.kind || 'image',
          true,
        ),
    ),
    {
      folder: importedView ? 'all' : folder,
      search,
      tag,
      sort,
    },
  ) as Asset[];
  const selection = assets
    .filter((a) => selected.has(a.id) && !a.readOnly)
    .map((a) => a.id);
  const currentFolder = folders.find((f) => f.id === folder);
  const allTags = [...new Set(assets.flatMap((a) => a.tags || []))].sort();
  const folderPaths = new Map<string, string>();
  function folderPath(id: string, seen = new Set<string>()): string {
    if (seen.has(id)) return '';
    seen.add(id);
    const item = folders.find((entry) => entry.id === id);
    if (!item) return '';
    return [item.parentId ? folderPath(item.parentId, seen) : '', item.name]
      .filter(Boolean)
      .join(' / ');
  }
  folders.forEach((item) => folderPaths.set(item.id, folderPath(item.id)));
  const isDescendant = (candidateId: string, ancestorId: string) =>
    isWithin(folders, candidateId, ancestorId);
  const folderRows = orderedTree(folders);
  const sortedFolders = folderRows.map(({ item }) => item);
  const branches = new Set(
    folders.map((item) => item.parentId).filter(Boolean),
  );
  const visibleFolders = folderRows.filter(({ item }) => {
    let ancestor = item.parentId;
    const seen = new Set<string>();
    while (ancestor && !seen.has(ancestor)) {
      if (collapsedFolders.has(ancestor)) return false;
      seen.add(ancestor);
      ancestor = folders.find((entry) => entry.id === ancestor)?.parentId;
    }
    return true;
  });
  const currentFolderName =
    currentFolder?.name ||
    (importedView
      ? 'Imported images'
      : folder === 'unfiled'
        ? 'Unfiled'
        : 'All media');
  const currentFolderPath = currentFolder
    ? folderPaths.get(currentFolder.id)
    : currentFolderName;
  function toggleFolderBranch(id: string) {
    setCollapsedFolders((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const canDropMedia = () => !busy && !onPick && draggedAssets.length > 0;
  function dropMedia(target: string | null) {
    const ids = draggedAssets;
    const valid = canDropMedia();
    setDraggedAssets([]);
    setDropTarget(null);
    if (!valid) return;
    run(async () => {
      await api('/api/assets/batch', 'POST', { ids, folderId: target });
      await onRefresh();
      setSelected(new Set());
      toast(`Moved ${ids.length} media file${ids.length === 1 ? '' : 's'}`);
    });
  }
  function canDrop(target: string | null) {
    return (
      isAdmin &&
      !busy &&
      !onPick &&
      !!draggedFolder &&
      (target || null) !==
        (folders.find((f) => f.id === draggedFolder)?.parentId || null) &&
      (!target || !isWithin(folders, target, draggedFolder))
    );
  }
  function dropFolder(target: string | null) {
    const item = folders.find((entry) => entry.id === draggedFolder);
    const valid = canDrop(target);
    setDraggedFolder(null);
    setDropTarget(null);
    if (!item || !valid) return;
    run(async () => {
      await api(`/api/folders/${item.id}`, 'PUT', {
        name: item.name,
        parentId: target,
      });
      await onRefresh();
      toast(`Moved ${item.name}`);
    });
  }
  const selectableVisible = filtered.filter((a) => !a.readOnly);
  const selectedVisible = selectableVisible.filter((a) =>
    selected.has(a.id),
  ).length;
  function chooseFolder(value: string) {
    setFolder(value);
    setFoldersOpen(false);
    setSelected(new Set());
  }
  function toggle(id: string, checked: boolean) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }
  function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    void action()
      .catch((e) => setError((e as Error).message))
      .finally(() => setBusy(false));
  }
  function open(mode: FormMode, asset?: Asset) {
    setError('');
    setMode(mode);
    setActiveAsset(asset || null);
    setName(
      asset?.name ||
        (mode === 'rename-folder' ? currentFolder?.name || '' : ''),
    );
    setTags(asset?.tags.join(', ') || '');
    setTagAction('add');
    setDestination(asset?.folderId || currentFolder?.id || '');
    setParentDestination(
      mode === 'folder'
        ? currentFolder?.id || ''
        : currentFolder?.parentId || '',
    );
  }
  async function save() {
    if (mode === 'folder') {
      const created = await api<MediaFolder>('/api/folders', 'POST', {
        name,
        parentId: parentDestination || null,
      });
      setFolder(created.id);
      setSelected(new Set());
    } else if (mode === 'rename-folder')
      await api(`/api/folders/${folder}`, 'PUT', {
        name,
        parentId: parentDestination || null,
      });
    else if (mode === 'asset')
      await api(`/api/assets/${activeAsset!.id}`, 'PATCH', {
        name,
        tags: parseTags(tags),
        folderId: destination || null,
      });
    else if (mode === 'move')
      await api('/api/assets/batch', 'POST', {
        ids: selection,
        folderId: destination || null,
      });
    else if (mode === 'tags')
      await api('/api/assets/batch', 'POST', {
        ids: selection,
        [tagAction === 'add' ? 'addTags' : 'removeTags']: parseTags(tags),
      });
    await onRefresh();
    setMode(null);
    toast('Changes saved');
    if (mode === 'move') setSelected(new Set());
  }
  async function remove() {
    if (deleting === 'folder') {
      await api(`/api/folders/${folder}`, 'DELETE');
      chooseFolder('all');
    } else {
      await api('/api/assets/batch', 'POST', {
        ids: selection,
        action: 'delete',
      });
      setSelected(new Set());
    }
    await onRefresh();
    setDeleting(null);
    toast('Deleted');
  }
  const titles = {
    folder: 'New folder',
    'rename-folder': 'Edit folder',
    asset: 'Image details',
    move: 'Move selected media',
    tags: 'Tag selected media',
  };
  const readOnlyAsset = mode === 'asset' && !!activeAsset?.readOnly;
  function uploadFiles(files: File[]) {
    run(async () => {
      await onUpload(
        files,
        currentFolder?.id || null,
        shareUpload ? shareWithSlideId : undefined,
        videoProfile,
      );
    });
  }
  return (
    <div
      className={`media-library ${onPick ? 'picker-library' : ''}${fileDrag ? ' is-file-drop' : ''}`}
      onDragOver={(event) => {
        // Files dragged from the desktop (not cards being moved to folders).
        if (onPick || !event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        setFileDrag(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node))
          setFileDrag(false);
      }}
      onDrop={(event) => {
        if (onPick || !event.dataTransfer.files.length) return;
        event.preventDefault();
        setFileDrag(false);
        if (!uploading && !busy)
          uploadFiles(Array.from(event.dataTransfer.files));
      }}
    >
      {fileDrag && (
        <div className="media-drop-overlay" aria-hidden="true">
          <UploadCloud size={36} />
          <strong>Drop files to upload</strong>
          <span>
            Into {currentFolderName}. Videos upload at{' '}
            {videoProfile === 'uhd'
              ? '4K, plus a 1080p copy'
              : videoProfile === 'quality'
                ? '1080p'
                : '720p'}
            .
          </span>
        </div>
      )}
      <LibraryFilters
        noun="Media"
        shown={filtered.length}
        total={assets.length}
        groups={groups}
        sites={sites}
        siteValue={siteValue}
        onSiteChange={onSiteChange}
        statuses={[
          { value: 'image', label: 'Images' },
          { value: 'video', label: 'Videos' },
        ]}
        statusLabel="Type"
        additionalActive={Number(!!tag) + Number(folder !== 'all')}
        onReset={() => {
          setTag('');
          setFolder('all');
        }}

        filter={{ query: search, group, status: mediaType }}
        searchPlaceholder="Search media or tags"
        onChange={(next) => {
          setSearch(next.query);
          setGroup(next.group);
          setMediaType(next.status);
          setSelected(new Set());
        }}
        additionalFilters={
          <label>
            Tags
            <select
              aria-label="Filter by tag"
              value={tag}
              onChange={(e) => {
                setTag(e.target.value);
                setSelected(new Set());
              }}
            >
              <option value="">All tags</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        }
      >
        <div className="slide-library-tools">
          <label className="slide-sort-control">
            Sort by
            <select
              aria-label="Sort media"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
              <option value="largest">Largest first</option>
              <option value="smallest">Smallest first</option>
            </select>
          </label>
          <fieldset className="slide-view-controls" aria-label="Media view">
            <Tool
              label="List view"
              active={display === 'list'}
              onClick={() => setDisplay('list')}
            >
              <List size={18} />
            </Tool>
            {(
              [
                ['small', 'Small grid', Grid3X3],
                ['medium', 'Medium grid', Grid2X2],
                ['large', 'Large grid', Square],
              ] as const
            ).map(([layout, label, Icon]) => (
              <Tool
                key={layout}
                label={label}
                active={display === layout}
                onClick={() => setDisplay(layout)}
              >
                <Icon size={18} />
              </Tool>
            ))}
          </fieldset>
          {onPick && (
            <button
              className="primary"
              onClick={() => uploadInput.current?.click()}
              disabled={busy || uploading}
            >
              <Upload size={17} />
              Upload
            </button>
          )}
        </div>
      </LibraryFilters>
      <div className="media-upload-inputs">
        {onPick && shareWithSlideId && (
          <label className="media-share-upload">
            <input
              type="checkbox"
              checked={shareUpload}
              onChange={(event) => setShareUpload(event.target.checked)}
            />
            Share uploaded media with this slide’s audience
          </label>
        )}
        <input
          ref={uploadInput}
          id={onPick ? undefined : 'workspace-media-upload'}
          type="file"
          multiple
          accept="image/*,video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
          hidden
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = '';
            if (files.length) uploadFiles(files);
          }}
        />
      </div>
      <div className="media-library-body">
        <div className="media-folder-sidebar">
          <button
            type="button"
            className="media-folder-picker"
            aria-label={`Choose media folder: ${currentFolderName}`}
            aria-expanded={foldersOpen}
            aria-controls={folderNavigationId}
            onClick={() => setFoldersOpen(!foldersOpen)}
          >
            <Folder size={18} />
            <span>{currentFolderName}</span>
            <ChevronDown size={18} />
          </button>
          {foldersOpen && currentFolder?.parentId && (
            <p className="mobile-folder-context">{currentFolderPath}</p>
          )}
          <nav
            id={folderNavigationId}
            className={`folder-navigation ${foldersOpen ? 'is-open' : ''}`}
            aria-label="Media folders"
          >
            <div className="folder-navigation-heading">
              <strong>Folders</strong>
              {isAdmin && !onPick && (
                <button
                  type="button"
                  onClick={() => open('folder')}
                  disabled={busy}
                >
                  <FolderPlus size={16} />
                  New folder
                </button>
              )}
            </div>
            <button
              className={`${folder === 'all' ? 'chosen' : ''} ${dropTarget === 'root' ? 'folder-drop-target' : ''}`}
              onDragOver={(event) => {
                if (canDrop(null)) {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                  setDropTarget('root');
                }
              }}
              onDragLeave={() => setDropTarget(null)}
              onDrop={(event) => {
                event.preventDefault();
                dropFolder(null);
              }}
              title={draggedFolder ? 'Move folder to top level' : undefined}
              onClick={() => chooseFolder('all')}
            >
              <Images size={16} />
              <span>All media</span>
              <small>{libraryAssets.length}</small>
            </button>
            <button
              className={`${folder === 'unfiled' ? 'chosen' : ''} ${dropTarget === 'unfiled' ? 'folder-drop-target' : ''}`}
              onDragOver={(event) => {
                if (canDropMedia()) {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                  setDropTarget('unfiled');
                }
              }}
              onDragLeave={() => setDropTarget(null)}
              onDrop={(event) => {
                event.preventDefault();
                dropMedia(null);
              }}
              onClick={() => chooseFolder('unfiled')}
            >
              <Folder size={16} />
              <span>Unfiled</span>
              <small>{libraryAssets.filter((a) => !a.folderId).length}</small>
            </button>
            {isAdmin && !onPick && importedAssets.length > 0 && (
              <button
                className={importedView ? 'chosen' : ''}
                title="Pictures created by importing PowerPoint slides"
                onClick={() => chooseFolder('imported')}
              >
                <Images size={16} />
                <span>Imported images</span>
                <small>{importedAssets.length}</small>
              </button>
            )}
            {visibleFolders.map(({ item: f, depth }) => (
              <div className="folder-tree-row" key={f.id}>
                {branches.has(f.id) && (
                  <button
                    type="button"
                    className="folder-branch-toggle"
                    style={{ left: depth * 16 }}
                    aria-label={`${collapsedFolders.has(f.id) ? 'Expand' : 'Collapse'} ${f.name}`}
                    aria-expanded={!collapsedFolders.has(f.id)}
                    onClick={() => toggleFolderBranch(f.id)}
                  >
                    {collapsedFolders.has(f.id) ? (
                      <ChevronRight size={16} />
                    ) : (
                      <ChevronDown size={16} />
                    )}
                  </button>
                )}
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        aria-current={folder === f.id ? 'page' : undefined}
                        aria-label={`${f.name} ${libraryAssets.filter((asset) => asset.folderId === f.id).length}`}
                        className={`${folder === f.id ? 'chosen' : ''} ${dropTarget === f.id ? 'folder-drop-target' : ''}`}
                        style={
                          {
                            paddingLeft: 30 + depth * 16,
                            '--folder-depth': depth,
                          } as React.CSSProperties
                        }
                        title={folderPaths.get(f.id)}
                        draggable={isAdmin && !busy && !onPick}
                        onDragStart={(event) => {
                          event.dataTransfer.setData(
                            'application/x-openframe-folder',
                            f.id,
                          );
                          event.dataTransfer.effectAllowed = 'move';
                          setDraggedAssets([]);
                          setDraggedFolder(f.id);
                        }}
                        onDragEnd={() => {
                          setDraggedFolder(null);
                          setDropTarget(null);
                        }}
                        onDragOver={(event) => {
                          if (canDrop(f.id) || canDropMedia()) {
                            event.preventDefault();
                            event.dataTransfer.dropEffect = 'move';
                            setDropTarget(f.id);
                          }
                        }}
                        onDragLeave={() => setDropTarget(null)}
                        onDrop={(event) => {
                          event.preventDefault();
                          if (draggedAssets.length) dropMedia(f.id);
                          else dropFolder(f.id);
                        }}
                        onClick={() => chooseFolder(f.id)}
                      />
                    }
                  >
                    <Folder size={16} />
                    <span>{f.name}</span>
                    <small>
                      {libraryAssets.filter((a) => a.folderId === f.id).length}
                    </small>
                  </TooltipTrigger>
                  <TooltipContent>{folderPaths.get(f.id)}</TooltipContent>
                </Tooltip>
              </div>
            ))}
          </nav>
        </div>
        <section className="media-results">
          <div className="media-results-heading">
            <div className="media-folder-title">
              <strong>{currentFolderName}</strong>
              {currentFolder?.parentId && (
                <span className="media-folder-path">{currentFolderPath}</span>
              )}
            </div>
            <span>{filtered.length} media files</span>
            <label
              className="media-video-quality"
              title="Applies to videos you upload next"
            >
              Video quality
              <select
                aria-label="Video quality"
                value={videoProfile}
                onChange={(event) =>
                  setVideoProfile(
                    event.target.value as 'economy' | 'quality' | 'uhd',
                  )
                }
              >
                <option value="economy">Economy · 720p</option>
                <option value="quality">Quality · 1080p</option>
                <option value="uhd">4K · 2160p + 1080p</option>
              </select>
            </label>

            {isAdmin && currentFolder && !onPick && (
              <>
                <button disabled={busy} onClick={() => open('rename-folder')}>
                  <Pencil size={15} />
                  Edit folder
                </button>
                <Tool
                  label="Delete folder"
                  disabled={busy}
                  onClick={() => {
                    setError('');
                    setDeleting('folder');
                  }}
                >
                  <Trash2 size={15} />
                </Tool>
              </>
            )}
          </div>
          {!onPick && (
            <div className="media-selection-bar">
              <label htmlFor="select-visible-media">
                <Checkbox
                  id="select-visible-media"
                  checked={
                    selectableVisible.length > 0 &&
                    selectedVisible === selectableVisible.length
                  }
                  indeterminate={
                    selectedVisible > 0 &&
                    selectedVisible < selectableVisible.length
                  }
                  disabled={!selectableVisible.length || busy}
                  onCheckedChange={(checked) =>
                    setSelected((previous) => {
                      const next = new Set(previous);
                      selectableVisible.forEach((a) =>
                        checked ? next.add(a.id) : next.delete(a.id),
                      );
                      return next;
                    })
                  }
                />
                <span>
                  {selection.length
                    ? `${selection.length} selected`
                    : 'Select visible'}
                </span>
              </label>
              {selection.length > 0 && (
                <>
                  <Tool
                    label="Clear selection"
                    onClick={() => setSelected(new Set())}
                  >
                    <X size={16} />
                  </Tool>
                  <button disabled={busy} onClick={() => open('move')}>
                    <FolderInput size={16} />
                    Move
                  </button>
                  <button disabled={busy} onClick={() => open('tags')}>
                    <Tags size={16} />
                    Tags
                  </button>
                  <Tool
                    label="Delete selected media"
                    disabled={busy}
                    onClick={() => {
                      setError('');
                      setDeleting('assets');
                    }}
                  >
                    <Trash2 size={17} />
                  </Tool>
                </>
              )}
            </div>
          )}
          {error && !mode && !deleting && (
            <p role="alert" className="inline-error">
              {error}
            </p>
          )}
          {filtered.length ? (
            <div
              className={
                display === 'list' ? 'media-browser-list' : 'media-browser-grid'
              }
              data-layout={display}
            >
              {filtered.map((a) => (
                <article
                  className={`media-entry ${selected.has(a.id) ? 'is-selected' : ''}`}
                  key={a.id}
                >
                  {!onPick && (
                    <Checkbox
                      aria-label={`Select ${a.name}`}
                      className="media-checkbox"
                      checked={selected.has(a.id)}
                      disabled={busy || a.readOnly}
                      onCheckedChange={(checked) => toggle(a.id, checked)}
                    />
                  )}
                  <button
                    draggable={!busy && !onPick && !a.readOnly}
                    onDragStart={(event) => {
                      const ids = selected.has(a.id) ? selection : [a.id];
                      event.dataTransfer.setData(
                        'application/x-openframe-media',
                        JSON.stringify(ids),
                      );
                      event.dataTransfer.effectAllowed = 'move';
                      setDraggedFolder(null);
                      setDraggedAssets(ids);
                    }}
                    onDragEnd={() => {
                      setDraggedAssets([]);
                      setDropTarget(null);
                    }}
                    className="media-image-button"
                    aria-label={
                      onPick
                        ? `Add ${a.name}`
                        : a.readOnly
                          ? `View ${a.name}`
                          : `Edit ${a.name}`
                    }
                    onClick={() => (onPick ? onPick(a) : open('asset', a))}
                  >
                    <img
                      draggable={false}
                      loading="lazy"
                      src={a.kind === 'video' ? a.poster?.url : a.url}
                      alt={a.name}
                    />
                    {(a.kind === 'video' || a.uhd) && (
                      <span className="media-video-badge">
                        {[a.kind === 'video' && 'VIDEO', a.uhd && '4K']
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    )}
                  </button>
                  <div className="media-entry-info">
                    <button
                      className="media-name"
                      title={a.name}
                      disabled={a.readOnly && !!onPick}
                      onClick={() => (onPick ? onPick(a) : open('asset', a))}
                    >
                      {baseName(a.name)}
                    </button>
                    <span className="media-dimensions">
                      {fileType(a.name)}
                      {a.kind === 'video'
                        ? `${Math.round((a.durationMs || 0) / 1000)} sec · ${(a.bytes / (1024 * 1024)).toFixed(1)} MB`
                        : `${a.width} × ${a.height} · ${(a.bytes / 1024).toFixed(0)} KB`}
                    </span>
                    {!onPick && !!usage.get(a.id) && (
                      <span className="item-usage">
                        Used in {usage.get(a.id)}{' '}
                        {usage.get(a.id) === 1 ? 'slide' : 'slides'}
                      </span>
                    )}
                    <span
                      className="media-folder-name"
                      title={folderPaths.get(a.folderId || '') || 'Unfiled'}
                    >
                      {folders.find((f) => f.id === a.folderId)?.name ||
                        'Unfiled'}
                    </span>
                    {a.hidden && (
                      <span className="media-source-slide">
                        {slides.find((x) => x.id === a.slideId) ? (
                          <button
                            type="button"
                            className="link-button"
                            onClick={() => onOpenSlide?.(a.slideId as string)}
                          >
                            Slide:{' '}
                            {slides.find((x) => x.id === a.slideId)?.name}
                          </button>
                        ) : (
                          'Slide no longer available'
                        )}
                      </span>
                    )}
                    {a.readOnly && (
                      <span className="badge">Shared / read-only</span>
                    )}
                    <div className="media-tags">
                      {(a.tags || []).slice(0, 1).map((t) => (
                        <button
                          key={t}
                          aria-label={`Filter tag ${t}`}
                          onClick={() => {
                            setTag(t);
                            setSelected(new Set());
                          }}
                        >
                          {t}
                        </button>
                      ))}
                      {(a.tags || []).length > 1 && (
                        <button
                          type="button"
                          aria-label={`Show all ${a.tags.length} tags for ${a.name}`}
                          onClick={() => open('asset', a)}
                        >
                          +{a.tags.length - 1}
                        </button>
                      )}
                    </div>
                  </div>
                  {!onPick && (
                    <ItemMenu
                      name={a.name}
                      actions={[
                        {
                          key: 'open',
                          label: a.readOnly ? 'View details' : 'Edit details',
                          icon: <Pencil size={16} />,
                          onSelect: () => open('asset', a),
                        },
                        !a.readOnly && {
                          key: 'tags',
                          label: 'Tags',
                          icon: <Tags size={16} />,
                          onSelect: () => open('asset', a),
                        },
                        !!onManageAccess &&
                          !a.readOnly &&
                          a.canShare !== false && {
                            key: 'access',
                            label: 'Manage access',
                            icon: <Users size={16} />,
                            onSelect: () => onManageAccess(a),
                          },
                        !a.readOnly && {
                          key: 'delete',
                          label: 'Delete',
                          icon: <Trash2 size={16} />,
                          destructive: true,
                          onSelect: () => {
                            setError('');
                            setSelected(new Set([a.id]));
                            setDeleting('assets');
                          },
                        },
                      ]}
                    />
                  )}
                  {!!a.accessTags?.length && (
                    <span
                      className="item-chip shared media-shared"
                      title={`Shared with ${a.accessTags.map((t) => t.name).join(', ')}`}
                    >
                      <Users size={13} /> {a.accessTags.length}
                    </span>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="small-empty">
              <Images size={32} />
              <p>
                {search || tag || group || mediaType || siteValue
                  ? 'No matching media.'
                  : 'No media in this folder.'}
              </p>
              {(search || tag || group || mediaType || siteValue) && (
                <button
                  onClick={() => {
                    setSearch('');
                    setTag('');
                    setGroup('');
                    setMediaType('');
                    onSiteChange?.('');
                  }}
                >
                  Clear filters
                </button>
              )}
              <button
                className="primary"
                onClick={() => uploadInput.current?.click()}
                disabled={busy}
              >
                <Upload size={16} />
                Upload files
              </button>
            </div>
          )}
        </section>
      </div>
      <Dialog
        open={!!mode}
        onOpenChange={(v) => {
          if (!v && !busy) setMode(null);
        }}
      >
        <DialogContent className="of-modal">
          <DialogTitle>{mode ? titles[mode] : 'Media'}</DialogTitle>
          <DialogDescription>
            {readOnlyAsset
              ? 'This image is shared through content and is read-only.'
              : mode === 'tags'
                ? `${selection.length} media files selected`
                : mode === 'asset'
                  ? 'Name, folder, and tags'
                  : mode === 'move'
                    ? `${selection.length} media files selected`
                    : 'Media folder'}
          </DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(save);
            }}
          >
            {(mode === 'folder' ||
              mode === 'rename-folder' ||
              mode === 'asset') && (
              <label>
                Name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={readOnlyAsset}
                  required
                  maxLength={mode === 'asset' ? 200 : 80}
                />
              </label>
            )}
            {(mode === 'move' || mode === 'asset') && (
              <label>
                Folder
                <select
                  value={destination}
                  disabled={readOnlyAsset}
                  onChange={(e) => setDestination(e.target.value)}
                >
                  <option value="">Unfiled</option>
                  {sortedFolders.map((f) => (
                    <option value={f.id} key={f.id}>
                      {indentedName(
                        f.name,
                        folderRows.find((row) => row.item.id === f.id)?.depth ||
                          0,
                      )}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {(mode === 'folder' || mode === 'rename-folder') && (
              <label>
                Folder location
                <select
                  aria-label="Folder location"
                  value={parentDestination}
                  onChange={(e) => setParentDestination(e.target.value)}
                >
                  <option value="">Top level</option>
                  {sortedFolders
                    .filter(
                      (f) =>
                        mode !== 'rename-folder' ||
                        (f.id !== folder && !isDescendant(f.id, folder)),
                    )
                    .map((f) => (
                      <option value={f.id} key={f.id}>
                        {indentedName(
                          f.name,
                          folderRows.find((row) => row.item.id === f.id)
                            ?.depth || 0,
                        )}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {mode === 'tags' && (
              <label>
                Action
                <select
                  value={tagAction}
                  onChange={(e) => setTagAction(e.target.value)}
                >
                  <option value="add">Add tags</option>
                  <option value="remove">Remove tags</option>
                </select>
              </label>
            )}
            {(mode === 'tags' || mode === 'asset') && (
              <TagInput
                label="Tags, separated by commas"
                existingLabel={
                  mode === 'tags' && tagAction === 'remove'
                    ? 'Choose existing tags to remove'
                    : 'Choose existing tags to add'
                }
                existingTags={allTags}
                value={tags}
                onChange={setTags}
                disabled={readOnlyAsset}
                placeholder="lobby, summer, events"
                required={mode === 'tags'}
              />
            )}
            {error && (
              <p className="inline-error" role="alert">
                {error}
              </p>
            )}
            <div className="dialog-actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => setMode(null)}
              >
                Cancel
              </button>
              {!readOnlyAsset && (
                <button className="primary" disabled={busy}>
                  <Check size={16} />
                  Save
                </button>
              )}
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={!!deleting}
        onOpenChange={(v) => {
          if (!v && !busy) setDeleting(null);
        }}
      >
        <AlertDialogContent className="of-modal">
          <AlertDialogTitle>
            {deleting === 'folder'
              ? `Delete ${currentFolder?.name}?`
              : `Delete ${selection.length} selected media files?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {deleting === 'folder'
              ? 'A folder must have no media or subfolders before it can be deleted.'
              : selection.some((id) => usage.get(id))
                ? `In use: ${selection.filter((id) => usage.get(id)).length} of these files appear in ${
                    new Set(
                      slides
                        .filter((slide) =>
                          (slide.layers || []).some(
                            (layer) =>
                              layer.assetId &&
                              selection.includes(layer.assetId),
                          ),
                        )
                        .map((slide) => slide.id),
                    ).size
                  } slides. Those slides and published playlists will show a “Removed media” placeholder.`
                : 'None of these files are used on a slide.'}
          </AlertDialogDescription>
          {error && (
            <p role="alert" className="inline-error">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <button disabled={busy} onClick={() => setDeleting(null)}>
              Cancel
            </button>
            <button
              className="danger"
              disabled={busy}
              onClick={() => run(remove)}
            >
              Delete
            </button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
