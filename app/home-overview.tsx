import {
  AlertTriangle,
  Check,
  CircleOff,
  LayoutTemplate,
  ListVideo,
  Monitor,
  MonitorPlay,
  UploadCloud,
} from 'lucide-react';
import type { Device, Library, Playlist, Slide } from './types';
import { connectionState, playbackState } from './device-status';
import { formatAgo, formatCentral } from './central-time';

type Attention = {
  key: string;
  tone: 'amber' | 'red';
  icon: typeof Monitor;
  title: string;
  detail: string;
  action: string;
  onAction: () => void;
};

// The landing page after sign-in: network health, what each screen shows,
// what needs someone, and what changed recently.
export function HomeOverview({
  library,
  canApprove,
  onScreens,
  onApprove,
  onOpenPlaylist,
  onOpenSlide,
  onNavigate,
}: {
  library: Library;
  canApprove: boolean;
  onScreens: (status?: 'online' | 'offline' | 'pending') => void;
  onApprove: (device: Device) => void;
  onOpenPlaylist: (playlist: Playlist) => void;
  onOpenSlide: (slide: Slide) => void;
  onNavigate: (view: 'slides' | 'playlists') => void;
}) {
  const devices = library.devices;
  const count = (state: string) =>
    devices.filter((d) => connectionState(d) === state).length;
  const playlistFor = (d: Device) =>
    library.playlists.find((p) => p.id === d.playlistId);
  const unpublished = library.playlists.filter(
    (p) => !p.readOnly && p.publicationState === 'changes',
  );
  const attention: Attention[] = [
    ...devices
      .filter((d) => !d.approved)
      .map((d): Attention => ({
        key: `pending-${d.id}`,
        tone: 'amber',
        icon: Monitor,
        title: `${d.name} is waiting for approval`,
        detail: d.requestedSiteNumber
          ? `Requested site ${d.requestedSiteNumber}`
          : 'Approve it with the pairing code it shows.',
        action: canApprove ? 'Approve' : 'View',
        onAction: () => (canApprove ? onApprove(d) : onScreens('pending')),
      })),
    ...devices
      .filter((d) => connectionState(d) === 'offline')
      .map((d): Attention => ({
        key: `offline-${d.id}`,
        tone: 'red',
        icon: CircleOff,
        title: `${d.name} is offline`,
        detail: d.lastSeen
          ? `Last seen ${formatAgo(d.lastSeen)}`
          : 'It has never connected.',
        action: 'View',
        onAction: () => onScreens('offline'),
      })),
    ...devices
      .filter((d) => d.approved && !d.playlistId)
      .map((d): Attention => ({
        key: `empty-${d.id}`,
        tone: 'amber',
        icon: MonitorPlay,
        title: `${d.name} has no playlist`,
        detail: 'It shows nothing until you assign one.',
        action: 'Assign',
        onAction: () => onScreens(),
      })),
    ...library.playlists
      .filter((p) => p.forkSyncError)
      .map((p): Attention => ({
        key: `sync-${p.id}`,
        tone: 'red',
        icon: AlertTriangle,
        title: `${p.name} stopped syncing`,
        detail: p.forkSyncError || '',
        action: 'Open',
        onAction: () => onOpenPlaylist(p),
      })),
    ...unpublished.map((p): Attention => ({
      key: `changes-${p.id}`,
      tone: 'amber',
      icon: UploadCloud,
      title: `${p.name} has unpublished changes`,
      detail: 'Screens keep the last published version until you publish.',
      action: 'Review',
      onAction: () => onOpenPlaylist(p),
    })),
  ];
  const recent = [
    ...library.slides.map((item) => ({
      kind: 'Slide' as const,
      item,
      at: item.updatedAt,
    })),
    ...library.playlists.map((item) => ({
      kind: 'Playlist' as const,
      item,
      at: item.updatedAt,
    })),
  ]
    .filter((entry) => entry.at)
    .sort((a, b) => Date.parse(b.at!) - Date.parse(a.at!))
    .slice(0, 6);
  const stats = [
    {
      key: 'online',
      label: 'Connected',
      tone: 'green',
      value: count('online'),
    },
    { key: 'offline', label: 'Offline', tone: 'red', value: count('offline') },
    {
      key: 'pending',
      label: 'Awaiting approval',
      tone: 'amber',
      value: count('pending'),
    },
  ] as const;
  return (
    <div className="home-overview">
      <section className="home-stats" aria-label="Screen health">
        {stats.map((stat) => (
          <button
            type="button"
            key={stat.key}
            className={`screen-stat${stat.value ? ` ${stat.tone}` : ''}`}
            onClick={() => onScreens(stat.key)}
          >
            <strong>{stat.value}</strong>
            <span>
              <span className="status-dot" />
              {stat.label}
            </span>
          </button>
        ))}
        <button
          type="button"
          className="screen-stat"
          onClick={() => onNavigate('playlists')}
        >
          <strong>{library.playlists.length}</strong>
          <span>
            <ListVideo size={14} /> Playlists
          </span>
        </button>
        <button
          type="button"
          className="screen-stat"
          onClick={() => onNavigate('slides')}
        >
          <strong>{library.slides.length}</strong>
          <span>
            <LayoutTemplate size={14} /> Slides
          </span>
        </button>
      </section>
      <div className="home-columns">
        <section className="home-panel" aria-labelledby="home-attention">
          <h2 id="home-attention">Needs attention</h2>
          {attention.length ? (
            <ul className="home-list">
              {attention.slice(0, 8).map((entry) => (
                <li key={entry.key} className={`home-item ${entry.tone}`}>
                  <entry.icon size={18} />
                  <div>
                    <strong>{entry.title}</strong>
                    <span>{entry.detail}</span>
                  </div>
                  <button
                    type="button"
                    className={entry.action === 'Approve' ? 'primary' : ''}
                    onClick={entry.onAction}
                  >
                    {entry.action}
                  </button>
                </li>
              ))}
              {attention.length > 8 && (
                <li className="home-more">
                  {attention.length - 8} more. Open Screens or Playlists to see
                  everything.
                </li>
              )}
            </ul>
          ) : (
            <p className="home-calm">
              <Check size={18} /> Everything is running. No screens or playlists
              need you right now.
            </p>
          )}
        </section>
        <section className="home-panel" aria-labelledby="home-recent">
          <h2 id="home-recent">Recent changes</h2>
          {recent.length ? (
            <ul className="home-list">
              {recent.map((entry) => (
                <li
                  key={`${entry.kind}-${entry.item.id}`}
                  className="home-item"
                >
                  {entry.kind === 'Slide' ? (
                    <LayoutTemplate size={18} />
                  ) : (
                    <ListVideo size={18} />
                  )}
                  <div>
                    <button
                      type="button"
                      className="link-button"
                      onClick={() =>
                        entry.kind === 'Slide'
                          ? onOpenSlide(entry.item as Slide)
                          : onOpenPlaylist(entry.item as Playlist)
                      }
                    >
                      {entry.item.name}
                    </button>
                    <span title={formatCentral(entry.at!)}>
                      {entry.kind} · changed {formatAgo(entry.at!)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="home-calm">Nothing has changed yet.</p>
          )}
        </section>
      </div>
      <section className="home-panel" aria-labelledby="home-playing">
        <h2 id="home-playing">What is playing where</h2>
        {devices.some((d) => d.approved) ? (
          <div className="audit-table-wrap">
            <table className="audit-table home-table">
              <thead>
                <tr>
                  <th scope="col">Screen</th>
                  <th scope="col">Site</th>
                  <th scope="col">Playlist</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {devices
                  .filter((d) => d.approved)
                  .sort((a, b) =>
                    a.name.localeCompare(b.name, undefined, { numeric: true }),
                  )
                  .map((d) => {
                    const site = library.sites?.find((s) => s.id === d.siteId);
                    const p = playlistFor(d);
                    const online = connectionState(d) === 'online';
                    return (
                      <tr key={d.id}>
                        <td>{d.name}</td>
                        <td>
                          {site
                            ? `${site.siteNumber} · ${site.name}`
                            : 'Unassigned'}
                        </td>
                        <td>
                          {p ? (
                            <button
                              type="button"
                              className="link-button"
                              onClick={() => onOpenPlaylist(p)}
                            >
                              {p.name}
                            </button>
                          ) : (
                            'Nothing assigned'
                          )}
                        </td>
                        <td>
                          <span className={`badge ${online ? 'green' : 'red'}`}>
                            {online ? playbackState(d, p) : 'Offline'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="home-calm">
            No screens yet.{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => onScreens()}
            >
              Add your first screen
            </button>
          </p>
        )}
      </section>
    </div>
  );
}
