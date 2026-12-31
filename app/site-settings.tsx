import { useEffect, useState } from 'react';
import { api, type Library } from './types';
import { SiteHistory } from './site-history';
import { suggestedSiteGroup } from './site-groups';
import { Button } from './components/ui/button';

type Site = {
  accessGroupId?: string | null;
  id: string;
  siteNumber: string;
  name: string;
  archivedAt: string | null;
};

// Settings → Sites: create, archive and give sites an approval group.
export function SiteSettings({
  groups = [],
  onRefresh,
}: {
  groups?: Library['groups'];
  onRefresh?: () => Promise<void>;
}) {
  const [sites, setSites] = useState<Site[]>([]);
  const [siteNumber, setSiteNumber] = useState('');
  const [siteName, setSiteName] = useState('');
  const [siteAccessGroup, setSiteAccessGroup] = useState('');
  const [siteAccessGroupChosen, setSiteAccessGroupChosen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void api<Site[]>('/api/sites')
      .then((list) => active && setSites(list))
      .catch((cause) => active && setError((cause as Error).message));
    return () => {
      active = false;
    };
  }, []);
  async function reload() {
    setSites(await api<Site[]>('/api/sites'));
    window.dispatchEvent(new Event('openframe:sites-changed'));
    await onRefresh?.();
  }
  async function run(action: () => Promise<void>) {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="site-settings" aria-labelledby="site-settings-heading">
      <h2 id="site-settings-heading">Sites</h2>
      <p className="muted">
        Sites are your locations. Screens, slides, playlists and data feeds can
        be filtered by site, and application keys can be issued for one.
        Existing unassigned keys keep their original feeds.
      </p>
      <p className="muted">
        Choose an access group to let its members and subgroups approve new
        screens requesting this site. Without a group, approval requires an
        administrator.
      </p>
      {sites.map((site) => (
        <div className="data-feed-token site-settings-row" key={site.id}>
          <span>
            {site.siteNumber} · {site.name}
            {site.archivedAt ? ' · Archived' : ''}
          </span>
          <label>
            Access group
            <select
              aria-label={`Access group for site ${site.siteNumber}`}
              value={site.accessGroupId || ''}
              disabled={busy}
              onChange={(event) =>
                void run(async () => {
                  await api(`/api/sites/${site.id}`, 'PATCH', {
                    accessGroupId: event.target.value || null,
                  });
                  await reload();
                })
              }
            >
              <option value="">Resource sharing only</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </label>
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await api(`/api/sites/${site.id}`, 'PATCH', {
                  archived: !site.archivedAt,
                });
                await reload();
              })
            }
          >
            {site.archivedAt ? 'Restore' : 'Archive'}
          </button>
        </div>
      ))}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            await api<Site>('/api/sites', 'POST', {
              siteNumber,
              name: siteName,
              accessGroupId: siteAccessGroup || null,
            });
            await reload();
            setSiteNumber('');
            setSiteName('');
            setSiteAccessGroup('');
            setSiteAccessGroupChosen(false);
          });
        }}
      >
        <fieldset disabled={busy}>
          <label>
            Site number
            <input
              value={siteNumber}
              onChange={(event) => {
                setSiteNumber(event.target.value);
                if (!siteAccessGroupChosen)
                  setSiteAccessGroup(
                    suggestedSiteGroup(event.target.value, groups)?.id || '',
                  );
              }}
              pattern="[0-9]{1,20}"
              maxLength={20}
              required
              placeholder="001"
            />
          </label>
          <label>
            Site name
            <input
              value={siteName}
              onChange={(event) => setSiteName(event.target.value)}
              maxLength={100}
              required
            />
          </label>
          <label>
            Access group
            <select
              aria-label="New site access group"
              value={siteAccessGroup}
              onChange={(event) => {
                setSiteAccessGroup(event.target.value);
                setSiteAccessGroupChosen(true);
              }}
            >
              <option value="">Resource sharing only</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </label>
          {!siteAccessGroupChosen && siteAccessGroup && (
            <p className="muted">
              Suggested because the group name includes this site number.
            </p>
          )}
          <p className="muted">
            An access group requires membership in that group or its descendants
            as well as resource access. Administrators retain access.
          </p>
          <Button type="submit">Create site</Button>
        </fieldset>
      </form>
      <SiteHistory sites={sites} />
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
