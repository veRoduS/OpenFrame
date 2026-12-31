import { KeyExpiryFields, KeyExpiryEditor } from './api-key-expiry';
import { formatCentral, formatCentralDate } from './central-time';
import { useSiteFilter } from './hooks/use-site-filter';
import { useEffect, useId, useRef, useState } from 'react';
import { DataFeedLimitSettings } from './data-feed-limit-settings';
import { DataFeedApplications } from './data-feed-applications';
import { DataFeedResetButton } from './data-feed-reset';
import {
  dataCardSettings,
  DataCardOptions,
  DataCardStylePicker,
  WidgetPropertySection,
} from './data-card-options';
import { Button } from './components/ui/button';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
} from './components/ui/alert-dialog';
import {
  Database,
  Plus,
  Copy,
  KeyRound,
  Trash2,
  Gauge,
  Hash,
  ChartLine,
  ChartColumn,
  Table2,
} from 'lucide-react';
import { api, type DataFeed, type Layer, type Library } from './types';
import { orderedTree, indentedName } from './hierarchy';
import { ManageAccessButton, type SharedResource } from './resource-access';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from './components/ui/dialog';
import './data-feeds.css';

export const dataModes = [
  { mode: 'metric', label: 'Metric', icon: Hash },
  { mode: 'progress', label: 'Progress bar', icon: Gauge },
  { mode: 'line', label: 'Line graph', icon: ChartLine },
  { mode: 'bar', label: 'Bar chart', icon: ChartColumn },
  // Table is an editor preset over the existing categories/bar wire format.
  { mode: 'table', label: 'Table', icon: Table2 },
] as const;
type Token = {
  id: string;
  name: string;
  expiresAt: string | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
};
export function exampleData(feed: DataFeed) {
  return Object.fromEntries(
    feed.fields.map((f) => [
      f.key,
      f.type === 'number'
        ? 42
        : f.type === 'series'
          ? [
              { time: '2026-10-06T09:00:00Z', value: 30 },
              { time: '2026-10-06T10:00:00Z', value: 42 },
            ]
          : [
              { label: 'North', value: 42 },
              { label: 'South', value: 35 },
            ],
    ]),
  );
}
function exampleRequest(feed: DataFeed, url: string) {
  return [
    `curl --request PUT '${url}'`,
    "  --header 'Authorization: Bearer YOUR_API_KEY'",
    "  --header 'Content-Type: application/json'",
    `  --data '${JSON.stringify(exampleData(feed))}'`,
  ].join(' \\' + '\n');
}
export function DataFeeds({
  feeds,
  sites = [],
  userId,
  groups = [],
  isAdmin,
  onRefresh,
  onAccess,
}: {
  feeds: DataFeed[];
  sites?: Library['sites'];
  userId?: string;
  groups?: Library['groups'];
  isAdmin: boolean;
  onRefresh: () => Promise<void>;
  onAccess: (resource: SharedResource) => void;
}) {
  const [applicationRevision, setApplicationRevision] = useState(0);
  const [maxFieldsPerFeed, setMaxFieldsPerFeed] = useState(100);
  const [query, setQuery] = useState('');
  const [filterSite, setFilterSite] = useSiteFilter('metrics', userId, sites);
  const [createSite, setCreateSite] = useState('');
  const [legacySite, setLegacySite] = useState('');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [group, setGroup] = useState('');
  const [fields, setFields] = useState<DataFeed['fields']>([
    { key: 'value', type: 'number' },
  ]);
  const [selected, setSelected] = useState<DataFeed | null>(null);
  const [snapshot, setSnapshot] = useState<{
    data: unknown;
    updatedAt: string | null;
  } | null>(null);
  const [tokens, setTokens] = useState<Token[]>([]);
  const [tokenName, setTokenName] = useState('');
  const [expires, setExpires] = useState<number | null>(90);
  const [secret, setSecret] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [revoking, setRevoking] = useState<Token | null>(null);
  const keyHelpId = useId();
  const [keyErrors, setKeyErrors] = useState<Record<number, string>>({});
  const refreshRef = useRef(onRefresh);
  useEffect(() => {
    refreshRef.current = onRefresh;
  }, [onRefresh]);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        await refreshRef.current();
      } catch {
        /* Keep the last visible feeds while disconnected. */
      }
      if (!stopped) timer = setTimeout(poll, 15000);
    }
    timer = setTimeout(poll, 15000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);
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
  const base = selected ? `/api/data-feeds/${selected.id}` : '';
  const selectedFeed = selected
    ? feeds.find((feed) => feed.id === selected.id) || selected
    : null;
  useEffect(() => {
    if (!selected) return;
    setName(selected.name);
    setSnapshot(null);
    setTokens([]);
    setError('');
    setDeleting(false);
    setNotice('');
    let stopped = false;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const response = await fetch(`${base}/data`, {
          cache: 'no-store',
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(8000)]),
        });
        const value = await response.json();
        if (!stopped) {
          if (response.ok) setSnapshot(value);
          else {
            setSnapshot(null);
            setError(value.error || 'Feed unavailable');
          }
        }
      } catch {
        /* Preserve last snapshot while reconnecting. */
      } finally {
        if (!stopped) timer = setTimeout(poll, 15000);
      }
    }
    void poll();
    if (!selected.readOnly)
      void api<Token[]>(`${base}/tokens`)
        .then((value) => {
          if (!stopped) setTokens(value);
        })
        .catch((cause) => {
          if (!stopped) setError(cause.message);
        });
    return () => {
      stopped = true;
      clearTimeout(timer);
      abort.abort();
    };
  }, [base, selected]);
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice('Copied');
    } catch {
      setError('Clipboard unavailable. Select and copy the text.');
    }
  }
  const visibleFeeds = feeds.filter(
    (feed) =>
      (!filterSite ||
        (filterSite === 'unassigned'
          ? !feed.siteId
          : feed.siteId === filterSite)) &&
      `${feed.name} ${feed.applicationName || ''} ${feed.siteNumber || ''} ${sites.find((site) => site.id === feed.siteId)?.name || ''}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const integrations = new Map<string, DataFeed[]>();
  for (const feed of visibleFeeds) {
    if (!feed.applicationId) continue;
    integrations.set(feed.applicationId, [
      ...(integrations.get(feed.applicationId) || []),
      feed,
    ]);
  }
  const feedRow = (feed: DataFeed) => (
    <article key={feed.id}>
      <button
        className="data-feed-open"
        onClick={() => {
          setSecret('');
          setLegacySite('');
          setSelected(feed);
        }}
      >
        <Database size={22} />
        <span>
          <strong>
            {feed.name}
            {feed.siteNumber ? ` · Site ${feed.siteNumber}` : ''}
          </strong>
          <small>
            {feed.fields.length} {feed.fields.length === 1 ? 'field' : 'fields'}{' '}
            · {feed.readOnly ? 'View only' : 'Can edit'}
            {feed.updatedAt
              ? ` · Updated ${formatCentral(feed.updatedAt)}`
              : ' · Waiting for first update'}
          </small>
        </span>
      </button>
      <ManageAccessButton
        resourceName={feed.name}
        tags={feed.accessTags}
        onClick={() =>
          onAccess({
            kind: 'data-feed',
            id: feed.id,
            name: feed.name,
          })
        }
      />
    </article>
  );
  return (
    <section className="data-feeds-page" aria-labelledby="data-feeds-heading">
      <h2 id="data-feeds-heading">Data feeds</h2>
      <p className="muted">
        Connect an application with an API key and send data to metrics,
        progress bars, graphs, and charts across your slides.
      </p>
      {isAdmin && (
        <DataFeedApplications
          key={applicationRevision}
          groups={groups}
          onRefresh={onRefresh}
        />
      )}
      {isAdmin && <DataFeedLimitSettings onChange={setMaxFieldsPerFeed} />}
      {isAdmin && (
        <DataFeedResetButton
          onComplete={async () => {
            setSelected(null);
            setSecret('');
            setApplicationRevision((value) => value + 1);
            await onRefresh();
          }}
        />
      )}
      <div className="data-feed-toolbar">
        <label>
          Site
          <select
            aria-label="Filter metrics by site"
            value={filterSite}
            onChange={(event) => setFilterSite(event.target.value)}
          >
            <option value="">All sites</option>
            <option value="unassigned">Unassigned</option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.siteNumber} · {site.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Find a feed
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name"
          />
        </label>
        <Button
          onClick={() => {
            setKeyErrors({});
            setCreating(true);
            setName('');
            setGroup('');
            setFields([{ key: 'value', type: 'number' }]);
            setError('');
          }}
        >
          <Plus size={18} /> New feed
        </Button>
      </div>
      {!feeds.length && (
        <div className="data-feed-empty">
          <Database size={32} />
          <h2>Connect your data</h2>
          <p>
            Use an application API key to create feeds and metrics
            automatically, or create a feed here and generate a key for its
            fixed fields.
          </p>
        </div>
      )}
      {!!feeds.length && (
        <div className="data-feed-list">
          {[...integrations].map(([applicationId, items]) => {
            const storeIds = [
              ...new Set(items.map((feed) => feed.siteId || 'unassigned')),
            ].sort((a, b) =>
              (
                sites.find((site) => site.id === a)?.siteNumber || '~'
              ).localeCompare(
                sites.find((site) => site.id === b)?.siteNumber || '~',
                undefined,
                { numeric: true },
              ),
            );
            return (
              <details
                className="data-feed-integration"
                key={applicationId}
                open={!!filterSite || !!query || storeIds.length === 1}
              >
                <summary>
                  <strong>
                    {items[0].applicationName || items[0].name.split(' · ')[0]}
                  </strong>
                  <small>
                    {storeIds.length}{' '}
                    {storeIds.length === 1 ? 'store' : 'stores'} ·{' '}
                    {new Set(items.map((feed) => feed.sourceKey)).size} sources
                  </small>
                </summary>
                {storeIds.map((id) => {
                  const storeFeeds = items
                    .filter((feed) => (feed.siteId || 'unassigned') === id)
                    .sort((a, b) =>
                      (a.sourceKey || a.name).localeCompare(
                        b.sourceKey || b.name,
                      ),
                    );
                  const site = sites.find((site) => site.id === id);
                  return (
                    <section
                      className="data-feed-store"
                      key={id}
                      aria-label={
                        site ? `Store ${site.siteNumber}` : 'Unassigned feeds'
                      }
                    >
                      <h3>
                        {site
                          ? `${site.siteNumber} · ${site.name}`
                          : storeFeeds[0].siteNumber
                            ? `Store ${storeFeeds[0].siteNumber}`
                            : 'Unassigned feeds'}
                      </h3>
                      {storeFeeds.map(feedRow)}
                    </section>
                  );
                })}
              </details>
            );
          })}
          {visibleFeeds.filter((feed) => !feed.applicationId).map(feedRow)}
          {!visibleFeeds.length && (
            <p className="muted">No feeds match these filters.</p>
          )}
        </div>
      )}
      <p>
        <a href="/api/data-feeds/guide" target="_blank" rel="noreferrer">
          API integration guide
        </a>{' '}
        ·{' '}
        <a href="/api/data-feeds/openapi.json" target="_blank" rel="noreferrer">
          OpenAPI contract
        </a>
      </p>
      <AlertDialog
        open={!!revoking}
        onOpenChange={(open) => !open && !busy && setRevoking(null)}
      >
        <AlertDialogContent className="of-modal">
          <AlertDialogTitle>Revoke API key?</AlertDialogTitle>
          <AlertDialogDescription>
            {revoking?.name} will immediately lose permission to update this
            feed. Create a replacement key and update the application to
            reconnect.
          </AlertDialogDescription>
          <div className="dialog-actions">
            <button disabled={busy} onClick={() => setRevoking(null)}>
              Cancel
            </button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await api(`${base}/tokens/${revoking!.id}`, 'DELETE');
                  setTokens(await api<Token[]>(`${base}/tokens`));
                  setRevoking(null);
                })
              }
            >
              Revoke API key
            </Button>
          </div>
          {error && (
            <p role="alert" className="inline-error">
              {error}
            </p>
          )}
        </AlertDialogContent>
      </AlertDialog>
      <Dialog
        open={creating}
        onOpenChange={(open) => !busy && setCreating(open)}
      >
        <DialogContent size="standard" className="of-modal data-feed-modal">
          <DialogTitle>New data feed</DialogTitle>
          <DialogDescription>
            Field keys are fixed once created. Use short names your integration
            can send.
          </DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const duplicate = fields.findIndex((field, i) =>
                fields.some((other, j) => i !== j && other.key === field.key),
              );
              if (duplicate >= 0) {
                setKeyErrors({ [duplicate]: 'Each field needs a unique key.' });
                const keys =
                  e.currentTarget.querySelectorAll<HTMLInputElement>(
                    'input[pattern]',
                  );
                keys[duplicate]?.focus();
                return;
              }
              setKeyErrors({});
              void run(async () => {
                await api('/api/data-feeds', 'POST', {
                  name,
                  managingGroupId: group || null,
                  siteId: createSite || null,
                  fields,
                });
                await onRefresh();
                setCreating(false);
              });
            }}
          >
            <fieldset disabled={busy}>
              <label>
                Site
                <select
                  aria-label="Feed site"
                  value={createSite}
                  required={sites.length > 0}
                  onChange={(event) => setCreateSite(event.target.value)}
                >
                  <option value="">
                    {sites.length ? 'Choose a site' : 'Unassigned'}
                  </option>
                  {sites
                    .filter((site) => !site.archivedAt)
                    .map((site) => (
                      <option key={site.id} value={site.id}>
                        {site.siteNumber} · {site.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={100}
                />
              </label>
              <label>
                Managing group
                <select
                  value={group}
                  onChange={(e) => setGroup(e.target.value)}
                >
                  <option value="">Personal</option>
                  {orderedTree(groups)
                    .filter(({ item }) => isAdmin || item.directMember)
                    .map(({ item, depth }) => (
                      <option key={item.id} value={item.id}>
                        {indentedName(item.name, depth)}
                      </option>
                    ))}
                </select>
              </label>
              <div className="data-feed-field-heading">Fields</div>
              <p className="field-help" id={keyHelpId}>
                Start each unique key with a letter. Use only letters, numbers,
                and underscores, up to 40 characters.
              </p>
              {fields.map((f, i) => (
                <div className="data-feed-field" key={i}>
                  <label>
                    Key
                    <input
                      value={f.key}
                      onChange={(e) => {
                        setKeyErrors((current) => {
                          const next = { ...current };
                          delete next[i];
                          return next;
                        });
                        setFields(
                          fields.map((v, j) =>
                            j === i ? { ...v, key: e.target.value } : v,
                          ),
                        );
                      }}
                      aria-invalid={!!keyErrors[i]}
                      aria-describedby={
                        keyErrors[i]
                          ? `${keyHelpId} ${keyHelpId}-${i}`
                          : keyHelpId
                      }
                      onInvalid={() =>
                        setKeyErrors((current) => ({
                          ...current,
                          [i]: 'Enter a key that matches the requirements above.',
                        }))
                      }
                      pattern="[A-Za-z][A-Za-z0-9_]{0,39}"
                      required
                      maxLength={40}
                    />
                    {keyErrors[i] && (
                      <p
                        className="field-error"
                        id={`${keyHelpId}-${i}`}
                        role="alert"
                      >
                        {keyErrors[i]}
                      </p>
                    )}
                  </label>
                  <label>
                    Type
                    <select
                      value={f.type}
                      onChange={(e) =>
                        setFields(
                          fields.map((v, j) =>
                            j === i
                              ? { ...v, type: e.target.value as typeof f.type }
                              : v,
                          ),
                        )
                      }
                    >
                      <option value="number">Number</option>
                      <option value="series">Time series</option>
                      <option value="categories">Categories</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    className="ghost"
                    aria-label={`Remove field ${i + 1}`}
                    disabled={fields.length === 1}
                    onClick={() => setFields(fields.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="ghost"
                disabled={fields.length >= maxFieldsPerFeed}
                onClick={() =>
                  setFields([...fields, { key: '', type: 'number' }])
                }
              >
                <Plus size={16} /> Add field
              </button>
              {error && (
                <p className="inline-error" role="alert">
                  {error}
                </p>
              )}
              <div className="data-feed-actions">
                <button
                  type="button"
                  className="ghost"
                  onClick={() => setCreating(false)}
                >
                  Cancel
                </button>
                <Button type="submit">Create feed</Button>
              </div>
            </fieldset>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setSelected(null);
            setSecret('');
          }
        }}
      >
        <DialogContent size="standard" className="of-modal data-feed-modal">
          <DialogTitle>{selected?.name}</DialogTitle>
          <DialogDescription>
            {selected?.readOnly
              ? 'View only. The managing group controls this feed.'
              : 'Manage updates and feed-specific API keys for this feed.'}
          </DialogDescription>
          {selected && (
            <>
              <p className="muted">
                Feed ID <code className="data-feed-id">{selected.id}</code>
              </p>
              {selected.siteNumber && <p>Site {selected.siteNumber}</p>}
              {isAdmin &&
                !selected.siteId &&
                !selected.applicationId &&
                !!sites.length && (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void run(async () => {
                        const next = await api<DataFeed>(
                          `${base}/assign-site`,
                          'POST',
                          { siteId: legacySite },
                        );
                        setSelected(next);
                        await onRefresh();
                        setLegacySite('');
                      });
                    }}
                  >
                    <fieldset disabled={busy}>
                      <p>
                        Assign this existing feed to its original location. Feed
                        ID, API keys, values, and published bindings are
                        preserved.
                      </p>
                      <label>
                        Original site
                        <select
                          aria-label="Original feed site"
                          value={legacySite}
                          required
                          onChange={(event) =>
                            setLegacySite(event.target.value)
                          }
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
                      <button>Assign feed site</button>
                    </fieldset>
                  </form>
                )}
              {!selected.readOnly && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void run(async () => {
                      const next = await api<DataFeed>(base, 'PUT', {
                        name,
                        managingGroupId: selected.managingGroupId || null,
                        fields: selectedFeed!.fields,
                      });
                      setSelected(next);
                      await onRefresh();
                    });
                  }}
                >
                  <fieldset disabled={busy}>
                    <label>
                      Name
                      <input
                        required
                        maxLength={100}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                      />
                    </label>
                    <button disabled={name.trim() === selected.name}>
                      Save name
                    </button>
                  </fieldset>
                </form>
              )}
              <button
                className="ghost"
                onClick={() =>
                  void copy(
                    JSON.stringify(
                      {
                        baseUrl: location.origin,
                        feedId: selected.id,
                        fields: selectedFeed!.fields,
                        update: {
                          method: 'PUT',
                          url: `${location.origin}${base}/data`,
                        },
                        authentication:
                          'API key in Authorization: Bearer YOUR_API_KEY, supplied separately',
                        guide: `${location.origin}/api/data-feeds/guide`,
                        openapi: `${location.origin}/api/data-feeds/openapi.json`,
                      },
                      null,
                      2,
                    ),
                  )
                }
              >
                <Copy size={16} /> Copy integration details
              </button>
              <h3>{snapshot?.data ? 'Latest snapshot' : 'Example payload'}</h3>
              <p className="muted">
                {snapshot?.updatedAt
                  ? `Updated ${formatCentral(snapshot.updatedAt)}`
                  : 'Waiting for first update'}
              </p>
              <pre className="data-feed-code">
                {JSON.stringify(
                  snapshot?.data ?? exampleData(selectedFeed!),
                  null,
                  2,
                )}
              </pre>
              {!selected.readOnly && (
                <>
                  <h3>
                    <KeyRound size={18} /> API keys
                  </h3>
                  <p className="muted">
                    Generate a separate key for each application that sends data
                    to this feed. Keys can update only this feed; they cannot
                    read data or edit slides. Set an expiry or choose Never
                    expires. They can be revoked at any time. Keys also stop
                    working if their creator loses Edit access.
                  </p>
                  {tokens.map((token) => (
                    <div className="data-feed-token" key={token.id}>
                      <span>
                        <strong>{token.name}</strong>
                        <small>
                          {token.revokedAt
                            ? 'Revoked'
                            : token.expiresAt === null
                              ? 'Never expires'
                              : `Expires ${formatCentralDate(token.expiresAt)}`}
                          {token.lastUsedAt
                            ? ` · Last used ${formatCentral(token.lastUsedAt)}`
                            : ' · Never used'}
                        </small>
                      </span>
                      {!token.revokedAt && (
                        <KeyExpiryEditor
                          name={token.name}
                          expiresAt={token.expiresAt}
                          onSave={async (days) => {
                            await api(`${base}/tokens/${token.id}`, 'PATCH', {
                              expiresInDays: days,
                            });
                            setTokens(await api<Token[]>(`${base}/tokens`));
                          }}
                        />
                      )}
                      <button
                        className="ghost"
                        disabled={busy || !!token.revokedAt}
                        onClick={() => setRevoking(token)}
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void run(async () => {
                        const result = await api<Token & { token: string }>(
                          `${base}/tokens`,
                          'POST',
                          { name: tokenName, expiresInDays: expires },
                        );
                        setSecret(result.token);
                        setTokenName('');
                        setTokens(await api<Token[]>(`${base}/tokens`));
                      });
                    }}
                  >
                    <fieldset disabled={busy}>
                      <label>
                        Application name
                        <input
                          required
                          value={tokenName}
                          maxLength={80}
                          onChange={(e) => setTokenName(e.target.value)}
                          placeholder="Sales dashboard integration"
                        />
                      </label>
                      <KeyExpiryFields value={expires} onChange={setExpires} />
                      <Button type="submit">Generate API key</Button>
                    </fieldset>
                  </form>
                  <Dialog
                    open={!!secret}
                    onOpenChange={(open) => !open && setSecret('')}
                  >
                    <DialogContent
                      size="standard"
                      className="of-modal data-feed-modal"
                    >
                      <DialogTitle>API key generated</DialogTitle>
                      <DialogDescription>
                        Copy this key now. You will not be able to see it again.
                        Store it in the application’s secrets configuration.
                      </DialogDescription>
                      <output className="data-feed-secret">
                        <code>{secret}</code>
                        <button onClick={() => void copy(secret)}>
                          <Copy size={16} /> Copy API key
                        </button>
                      </output>
                      <p className="muted">
                        This key can send updates only to {selected.name}.
                      </p>
                      <label className="data-feed-endpoint">
                        Update URL
                        <input
                          readOnly
                          value={`${location.origin}${base}/data`}
                          onFocus={(event) => event.target.select()}
                        />
                      </label>
                      <pre className="data-feed-code">{`Authorization: Bearer YOUR_API_KEY`}</pre>
                      <p>
                        Use PUT with Content-Type: application/json and the
                        example payload in this feed’s integration details.
                      </p>
                      <button
                        className="ghost"
                        onClick={() =>
                          void copy(`${location.origin}${base}/data`)
                        }
                      >
                        <Copy size={16} /> Copy update URL
                      </button>
                      {notice && <output>{notice}</output>}
                      {error && (
                        <p className="inline-error" role="alert">
                          {error}
                        </p>
                      )}
                      <div className="data-feed-actions">
                        <button onClick={() => setSecret('')}>Done</button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </>
              )}
              <h3>Send an update</h3>
              <pre className="data-feed-code">
                {exampleRequest(
                  selectedFeed!,
                  `${location.origin}${base}/data`,
                )}
              </pre>
              <button
                className="ghost"
                onClick={() =>
                  void copy(
                    exampleRequest(
                      selectedFeed!,
                      `${location.origin}${base}/data`,
                    ),
                  )
                }
              >
                <Copy size={16} /> Copy request example
              </button>
              <button
                className="ghost"
                onClick={() =>
                  void copy(JSON.stringify(exampleData(selectedFeed!), null, 2))
                }
              >
                <Copy size={16} /> Copy example payload
              </button>
              {notice && <output>{notice}</output>}
              {error && (
                <p className="inline-error" role="alert">
                  {error}
                </p>
              )}
              {!selected.readOnly && (
                <div className="data-feed-actions">
                  {deleting ? (
                    <>
                      <span>
                        Delete this feed and its feed-specific API keys? Widgets
                        keep their layout and settings and become disconnected.
                        Application keys remain active and can recreate a feed
                        on the next push; delete the application for a complete
                        reset.
                      </span>
                      <button
                        className="ghost"
                        disabled={busy}
                        onClick={() => setDeleting(false)}
                      >
                        Cancel
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            await api(
                              `${base}?disconnectWidgets=true`,
                              'DELETE',
                            );
                            await onRefresh();
                            setSelected(null);
                            setSecret('');
                            setApplicationRevision((value) => value + 1);
                          })
                        }
                      >
                        Delete feed
                      </button>
                    </>
                  ) : (
                    <button className="ghost" onClick={() => setDeleting(true)}>
                      <Trash2 size={16} /> Delete feed
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

const storeSourceValue = (binding: {
  applicationId: string;
  sourceKey: string;
}) => `store:${binding.applicationId}:${binding.sourceKey}`;

export function DataWidgetOptions({
  layer,
  feeds,
  onChange,
}: {
  layer: Layer;
  feeds: DataFeed[];
  onChange: (value: NonNullable<Layer['data']>) => void;
}) {
  const config = layer.data!;
  const split = config.card?.style === 'split';
  const feed = feeds.find((f) => f.id === config.feedId);
  const expected =
    config.mode === 'line'
      ? 'series'
      : config.mode === 'bar'
        ? 'categories'
        : 'number';
  const fields = feed?.fields.filter((f) => f.type === expected) || [];
  const patch = (value: Partial<typeof config>) =>
    onChange({ ...config, ...value });
  // Site-bound application feeds share one (application, source) identity
  // across stores, so offer each source once and let the server pick the
  // screen's own store feed at delivery.
  const storeSources = Object.values(
    feeds.reduce<
      Record<
        string,
        {
          value: string;
          applicationId: string;
          sourceKey: string;
          name: string;
          example: DataFeed;
        }
      >
    >((sources, f) => {
      if (!f.siteId || !f.applicationId || !f.sourceKey) return sources;
      const value = storeSourceValue({
        applicationId: f.applicationId,
        sourceKey: f.sourceKey,
      });
      const current = sources[value];
      const score = (v: DataFeed) =>
        v.fields.filter((field) => field.type === expected).length;
      if (!current || score(f) > score(current.example))
        sources[value] = {
          value,
          applicationId: f.applicationId,
          sourceKey: f.sourceKey,
          name: f.name,
          example: f,
        };
      return sources;
    }, {}),
  ).sort((a, b) => a.name.localeCompare(b.name));
  const fixedFeeds = feeds
    .filter((f) => !storeSources.length || !f.siteId || !f.applicationId)
    .concat(
      // A widget saved with a fixed store feed keeps showing its choice.
      feed && !config.siteBinding && feed.siteId && feed.applicationId
        ? [feed]
        : [],
    )
    .map((f) => (
      <option key={f.id} value={f.id}>
        {f.name}
        {f.siteNumber ? ` · Site ${f.siteNumber}` : ''}
      </option>
    ));
  const valueFields = (
    <>
      <label>
        Unit / suffix
        <input
          maxLength={20}
          value={config.unit}
          onChange={(e) => patch({ unit: e.target.value })}
          placeholder="USD, units, %"
        />
      </label>
      <label>
        Decimal places
        <input
          type="number"
          min={0}
          max={4}
          value={config.decimals}
          onChange={(e) => patch({ decimals: Number(e.target.value) })}
        />
      </label>
    </>
  );
  const goalFields = (
    <>
      {config.mode === 'progress' && (
        <>
          <label>
            Target field
            <select
              value={config.targetField}
              onChange={(e) => patch({ targetField: e.target.value })}
            >
              <option value="">Fixed target</option>
              {feed?.fields
                .filter((f) => f.type === 'number')
                .map((f) => (
                  <option key={f.key}>{f.key}</option>
                ))}
            </select>
          </label>
          {!config.targetField && (
            <label>
              Target
              <input
                type="number"
                min={0.000001}
                max={1e12}
                value={config.target}
                onChange={(e) => patch({ target: Number(e.target.value) })}
              />
            </label>
          )}
          {!split && (
            <label>
              Orientation
              <select
                value={config.orientation}
                onChange={(e) =>
                  patch({
                    orientation: e.target.value as typeof config.orientation,
                  })
                }
              >
                <option value="horizontal">Horizontal</option>
                <option value="vertical">Vertical</option>
              </select>
            </label>
          )}
        </>
      )}
    </>
  );
  const footerFields = (
    <>
      <label className="data-feed-checkbox">
        <input
          type="checkbox"
          checked={config.showUpdated}
          onChange={(e) => patch({ showUpdated: e.target.checked })}
        />
        Show update time
      </label>
      <label>
        Mark stale after (minutes)
        <input
          type="number"
          min={1}
          max={10080}
          value={config.staleAfterMinutes}
          onChange={(e) => patch({ staleAfterMinutes: Number(e.target.value) })}
        />
      </label>
    </>
  );
  return (
    <div className="data-widget-options">
      <label>
        Number preset
        <select
          aria-label="Number preset"
          value=""
          onChange={(event) => {
            const preset = event.target.value;
            if (!preset) return;
            patch({
              decimals:
                preset === 'currency' ? 2 : preset === 'percentage' ? 1 : 0,
              unit: preset === 'percentage' ? '%' : '',
              card: {
                ...dataCardSettings(config),
                style: config.card?.style || 'plain',
                prefix: preset === 'currency' ? '$' : '',
              },
            });
          }}
        >
          <option value="">Choose format…</option>
          <option value="number">Whole number</option>
          <option value="currency">Currency · $1,234.56</option>
          <option value="percentage">Percentage · 42.5%</option>
        </select>
        <span className="muted">
          Percentage uses values already on a 0–100 scale.
        </span>
      </label>
      <WidgetPropertySection title="Card style and title">
        <DataCardStylePicker
          config={config}
          onChange={(card) => patch({ card })}
        />
        <label>
          Title
          <input
            maxLength={80}
            value={config.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
      </WidgetPropertySection>
      <WidgetPropertySection title="Data source">
        <label>
          Data feed
          <select
            aria-label="Data feed"
            value={
              config.siteBinding
                ? storeSourceValue(config.siteBinding)
                : config.feedId || ''
            }
            onChange={(e) => {
              const source = storeSources.find(
                (v) => v.value === e.target.value,
              );
              const f = source
                ? source.example
                : feeds.find((v) => v.id === e.target.value);
              if (!f) {
                patch({ feedId: null, siteBinding: undefined });
                return;
              }
              const compatible = (key: string | undefined, type: string) =>
                f.fields.some(
                  (field) => field.key === key && field.type === type,
                )
                  ? key || ''
                  : '';
              patch({
                feedId: f.id,
                siteBinding: source
                  ? {
                      applicationId: source.applicationId,
                      sourceKey: source.sourceKey,
                    }
                  : undefined,
                field:
                  compatible(config.field, expected) ||
                  f.fields.find((value) => value.type === expected)?.key ||
                  '',
                targetField: compatible(config.targetField, 'number'),
                ...(config.card
                  ? {
                      card: {
                        ...config.card,
                        deltaField: compatible(
                          config.card.deltaField,
                          'number',
                        ),
                        rowDeltaField: compatible(
                          config.card.rowDeltaField,
                          'categories',
                        ),
                      },
                    }
                  : {}),
              });
            }}
          >
            <option value="">Choose a feed</option>
            {storeSources.length > 0 && (
              <optgroup label="Follows each screen’s store">
                {storeSources.map((source) => (
                  <option key={source.value} value={source.value}>
                    {source.name}
                  </option>
                ))}
              </optgroup>
            )}
            {storeSources.length > 0 ? (
              <optgroup label="One fixed feed">{fixedFeeds}</optgroup>
            ) : (
              fixedFeeds
            )}
          </select>
        </label>
        {!config.feedId && (
          <p className="muted">
            This widget is disconnected. Its layout and settings are saved.
            Choose a replacement feed when your integration is ready.
          </p>
        )}
        {config.siteBinding && (
          <p className="muted">
            Each screen shows this source from its own store. Fields come from{' '}
            {feed?.siteNumber ? `Site ${feed.siteNumber}` : 'an example store'};
            stores without matching metrics show as unavailable.
          </p>
        )}
        <label>
          Value field
          <select
            aria-label="Value field"
            value={config.field}
            onChange={(e) => patch({ field: e.target.value })}
          >
            <option value="">Choose a {expected} field</option>
            {fields.map((f) => (
              <option key={f.key}>{f.key}</option>
            ))}
          </select>
        </label>
        {!feeds.length && (
          <p className="muted">
            Create a feed under Settings → Data feeds first.
          </p>
        )}
      </WidgetPropertySection>
      {!split && (
        <WidgetPropertySection title="Value and number format">
          {valueFields}
        </WidgetPropertySection>
      )}
      {!split && config.mode === 'progress' && (
        <WidgetPropertySection title="Goal and orientation">
          {goalFields}
        </WidgetPropertySection>
      )}
      {split && (
        <DataCardOptions
          config={config}
          feed={feed}
          valueFields={valueFields}
          goalFields={goalFields}
          footerFields={footerFields}
          onChange={(card) => patch({ card })}
        />
      )}
      {config.mode !== 'metric' && !split && (
        <WidgetPropertySection title="Chart colors">
          <label>
            Accent color
            <input
              type="color"
              value={config.accent}
              onChange={(e) => patch({ accent: e.target.value })}
            />
          </label>
          <label>
            Track / grid color
            <input
              type="color"
              value={config.track}
              onChange={(e) => patch({ track: e.target.value })}
            />
          </label>
        </WidgetPropertySection>
      )}
      {!split && (
        <WidgetPropertySection title="Footer and freshness" open={false}>
          {footerFields}
        </WidgetPropertySection>
      )}
    </div>
  );
}
