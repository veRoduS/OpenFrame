import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type SyntheticEvent,
} from 'react';
import {
  minimumPasswordLength,
  maximumPasswordLength,
} from '../server/password-policy.mjs';
import {
  ChevronRight,
  Copy,
  KeyRound,
  Plus,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { api } from './types';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from './components/ui/dialog';
import { orderedTree, isWithin, indentedName } from './hierarchy';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import './accounts.css';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
} from './components/ui/alert-dialog';

export type User = {
  home?: { siteId: string | null; groupId: string; label: string } | null;
  stores?: { siteId: string; groupId: string; label: string }[];
  id: string;
  username: string;
  name: string;
  role: string;
  disabled: number;
};
export type Auth = { setup: boolean; authenticated: boolean; user?: User };
type Group = {
  id: string;
  name: string;
  parentId: string | null;
  canManage: boolean;
  members: (User & {
    role: string;
    accountRole?: string;
    directRole?: string | null;
  })[];
};
export type StoreOption = {
  id: string;
  siteNumber: string;
  name: string;
  archivedAt?: string | null;
  accessGroupId?: string | null;
};
type Resource = { kind: string; id: string; name: string };
const fields = (event: SyntheticEvent<HTMLFormElement>) => {
  event.preventDefault();
  return Object.fromEntries(
    [...new FormData(event.currentTarget)].map(([key, value]) => [
      key,
      typeof value === 'string' ? value : '',
    ]),
  ) as Record<string, string>;
};
async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const input = document.createElement('textarea');
  input.value = value;
  input.setAttribute('readonly', '');
  input.style.position = 'fixed';
  input.style.opacity = '0';
  document.body.append(input);
  input.select();
  const copyCommand = Reflect.get(document, 'execCommand') as
    | ((command: string) => boolean)
    | undefined;
  const copied = copyCommand?.call(document, 'copy') ?? false;
  input.remove();
  if (!copied)
    throw new Error('Copy is unavailable. Select and copy the link instead.');
}

export function PasswordSettings({ user }: { user: User }) {
  const requirementsId = useId();
  const confirmErrorId = useId();
  const confirmInput = useRef<HTMLInputElement>(null);
  const [confirmError, setConfirmError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      {notice && <output className="account-notice">{notice}</output>}
      <section className="account-section">
        <h2>Change password</h2>
        <p className="muted">
          {user.name} · {user.username}
        </p>
        <form
          className="account-form"
          onSubmit={(e) => {
            const form = e.currentTarget;
            const data = fields(e);
            if (data.password !== data.confirm) {
              setConfirmError(
                'New passwords do not match. Re-enter the new password.',
              );
              confirmInput.current?.focus();
              return;
            }
            setConfirmError('');
            void run(async () => {
              await api('/api/account/password', 'POST', {
                currentPassword: data.currentPassword,
                password: data.password,
              });
              form.reset();
              setNotice(
                'Password changed. Other sessions have been signed out.',
              );
            });
          }}
        >
          <label>
            Current password
            <input
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            New password
            <input
              name="password"
              aria-describedby={requirementsId}
              onChange={() => setConfirmError('')}
              type="password"
              autoComplete="new-password"
              minLength={minimumPasswordLength}
              maxLength={maximumPasswordLength}
              required
            />
          </label>
          <p className="field-help" id={requirementsId}>
            Use {minimumPasswordLength}–{maximumPasswordLength} characters.
          </p>
          <label>
            Confirm new password
            <input
              name="confirm"
              ref={confirmInput}
              aria-invalid={!!confirmError}
              aria-describedby={confirmError ? confirmErrorId : requirementsId}
              onChange={() => setConfirmError('')}
              type="password"
              autoComplete="new-password"
              minLength={minimumPasswordLength}
              maxLength={maximumPasswordLength}
              required
            />
          </label>
          {confirmError && (
            <p className="field-error" id={confirmErrorId} role="alert">
              {confirmError}
            </p>
          )}
          <button className="primary" disabled={busy}>
            <KeyRound size={16} />
            Change password
          </button>
        </form>
      </section>
    </div>
  );
}

export function Accounts({
  user,
  refresh,
  sites = [],
}: {
  user: User;
  refresh: () => Promise<void>;
  sites?: StoreOption[];
}) {
  const [dragged, setDragged] = useState<{
    type: 'group';
    id: string;
  } | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [tab, setTab] = useState('groups');
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState<'user' | 'group' | null>(null);
  const [credentials, setCredentials] = useState<{
    name: string;
    username: string;
    password: string;
  } | null>(null);
  const [invitation, setInvitation] = useState<{
    value: string;
    group: boolean;
  } | null>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const isAdmin = user.role === 'admin';
  const reload = useCallback(async () => {
    setGroups(
      (await api<Group[]>('/api/groups')).map((group) => ({
        ...group,
        members: group.members.filter((person) => person.username !== 'admin'),
      })),
    );
    if (isAdmin)
      setUsers(
        (await api<User[]>('/api/users')).filter(
          (person) => person.username !== 'admin',
        ),
      );
  }, [isAdmin]);
  useEffect(() => {
    void reload().catch((e) => setError(e.message));
  }, [reload]);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function canDropGroup(target: string | null) {
    if (!isAdmin || busy || !dragged) return false;
    return (
      (!target || !isWithin(groups, target, dragged.id)) &&
      (groups.find((group) => group.id === dragged.id)?.parentId || null) !==
        target
    );
  }
  function dropInto(target: string | null) {
    const item = dragged;
    const valid = canDropGroup(target);
    setDragged(null);
    setDropTarget(null);
    if (!item || !valid) return;
    void run(async () => {
      await api(`/api/groups/${item.id}`, 'PATCH', { parentId: target });
      await reload();
      await refresh();
      setNotice('Group moved. Inherited access has been updated.');
    });
  }
  const orderedGroups = orderedTree(groups).map(({ item: group, depth }) => ({
    group,
    depth,
    memberCount: group.members.filter(
      (person) => person.accountRole !== 'admin',
    ).length,
    subgroupCount: groups.filter((entry) => entry.parentId === group.id).length,
  }));
  return (
    <Tabs
      className="accounts"
      value={tab}
      onValueChange={(value) => setTab(String(value))}
    >
      <TabsList
        className="account-tabs"
        aria-label="Account settings"
        activateOnFocus
      >
        {[
          ['groups', 'Groups', Users],
          ...(isAdmin ? [['users', 'Users', UserRound]] : []),
        ].map(([id, title, Icon]) => {
          const Glyph = Icon as typeof Users;
          return (
            <TabsTrigger key={id as string} value={id as string}>
              <Glyph size={17} />
              {title as string}
            </TabsTrigger>
          );
        })}
      </TabsList>
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      {notice && <output className="account-notice">{notice}</output>}
      {isAdmin && (
        <TabsContent value="users">
          <section className="account-section">
            <div className="account-section-heading">
              <h2>Users</h2>
              <button
                type="button"
                className="primary"
                onClick={() => setAdding('user')}
              >
                <Plus size={16} />
                New user
              </button>
            </div>
            <Dialog
              open={adding === 'user'}
              onOpenChange={(open) => !busy && setAdding(open ? 'user' : null)}
            >
              <DialogContent className="of-modal">
                <DialogTitle>New user</DialogTitle>
                <DialogDescription>
                  They get a one-time password to sign in with and choose their
                  own afterwards.
                </DialogDescription>
                <form
                  className="account-dialog-form"
                  onSubmit={(e) => {
                    const form = e.currentTarget;
                    const data = fields(e);
                    void run(async () => {
                      const result = await api<{
                        user: User;
                        password: string;
                      }>('/api/users', 'POST', data);
                      setCredentials({
                        name: result.user.name,
                        username: result.user.username,
                        password: result.password,
                      });
                      form.reset();
                      setAdding(null);
                      await reload();
                    });
                  }}
                >
                  <label>
                    Full name
                    <input name="name" required maxLength={100} />
                  </label>
                  <label>
                    Username
                    <input
                      name="username"
                      required
                      pattern="[a-z0-9][a-z0-9._\-]{2,63}"
                      autoComplete="off"
                    />
                  </label>
                  <button className="primary" disabled={busy}>
                    <Plus size={16} />
                    Add user
                  </button>
                </form>
                {error && (
                  <p className="inline-error" role="alert">
                    {error}
                  </p>
                )}
              </DialogContent>
            </Dialog>
            {!users.length && (
              <div className="account-empty">
                <strong>No other people yet</strong>
                <p className="muted">
                  Choose New user to give someone their own sign-in. The
                  built-in administrator account is not listed here.
                </p>
              </div>
            )}
            <div className="account-list">
              {users.map((item) => (
                <div className="account-row" key={item.id}>
                  <div>
                    <button
                      className="user-name-button"
                      onClick={() => setSelectedUser(item)}
                    >
                      {item.name}
                    </button>
                    <span>
                      {item.username} ·{' '}
                      {item.role === 'admin'
                        ? 'Admin'
                        : item.disabled
                          ? 'Disabled'
                          : 'User'}
                    </span>
                  </div>
                  <div className="account-actions">
                    {!item.disabled && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            const result = await api<{ invitation: string }>(
                              `/api/users/${item.id}/invitation`,
                              'POST',
                            );
                            setInvitation({
                              value: result.invitation,
                              group: false,
                            });
                          })
                        }
                      >
                        <KeyRound size={16} />
                        Password invitation
                      </button>
                    )}
                    {item.id !== user.id && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              await api(`/api/users/${item.id}`, 'PATCH', {
                                disabled: !item.disabled,
                              });
                              await reload();
                            })
                          }
                        >
                          {item.disabled ? 'Enable' : 'Disable'}
                        </button>
                        <button
                          className="danger"
                          disabled={busy}
                          aria-label={`Delete ${item.name}`}
                          onClick={() => {
                            setError('');
                            setDeletingUser(item);
                          }}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </TabsContent>
      )}
      <TabsContent value="groups">
        <section className="account-section group-directory">
          {isAdmin && (
            <div className="group-drag-tools">
              <h2>Groups</h2>
              <p className="muted">
                Open a group to manage members or its location. Drag a group
                heading onto another group to move it inside.
              </p>
              <p className="group-admin-note">
                Admins manage every group and have unrestricted access to all
                content.
              </p>
            </div>
          )}

          {isAdmin && (
            <>
              <button
                type="button"
                className="primary account-new-group"
                onClick={() => setAdding('group')}
              >
                <Plus size={16} />
                New group
              </button>
              <Dialog
                open={adding === 'group'}
                onOpenChange={(open) =>
                  !busy && setAdding(open ? 'group' : null)
                }
              >
                <DialogContent className="of-modal">
                  <DialogTitle>New group</DialogTitle>
                  <DialogDescription>
                    Groups organize people and content. Put a group inside
                    another to inherit its access.
                  </DialogDescription>
                  <form
                    className="account-dialog-form"
                    onSubmit={(e) => {
                      const form = e.currentTarget;
                      const data = fields(e);
                      void run(async () => {
                        const created = await api<Group>(
                          '/api/groups',
                          'POST',
                          {
                            name: data.name,
                            parentId: data.parentId || null,
                          },
                        );
                        form.reset();
                        setAdding(null);
                        await reload();
                        setExpandedGroup(created.id);
                      });
                    }}
                  >
                    <label>
                      Group name
                      <input
                        name="name"
                        required
                        maxLength={100}
                        placeholder="Group name"
                      />
                    </label>
                    <label>
                      Group location
                      <select name="parentId" defaultValue="">
                        <option value="">Top level</option>
                        {orderedGroups
                          .filter(({ group }) => group.canManage)
                          .map(({ group, depth }) => (
                            <option key={group.id} value={group.id}>
                              {indentedName(group.name, depth)}
                            </option>
                          ))}
                      </select>
                    </label>
                    <button disabled={busy}>
                      <Plus size={16} />
                      Create group
                    </button>
                  </form>
                  {error && (
                    <p className="inline-error" role="alert">
                      {error}
                    </p>
                  )}
                </DialogContent>
              </Dialog>
            </>
          )}
          {!groups.length && <p className="account-empty">No groups yet.</p>}
          <div className="group-tree">
            {orderedGroups.map(
              ({ group, depth, memberCount, subgroupCount }) => (
                <section
                  className={`group-section ${dropTarget === group.id ? 'organization-drop-target' : ''}`}
                  onDragOver={(event) => {
                    if (canDropGroup(group.id)) {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                      setDropTarget(group.id);
                    }
                  }}
                  onDragLeave={() => setDropTarget(null)}
                  onDrop={(event) => {
                    event.preventDefault();
                    dropInto(group.id);
                  }}
                  key={group.id}
                  style={{
                    marginLeft: `${Math.min(depth, 4) * 14}px`,
                  }}
                >
                  <div className="group-summary">
                    <h2>
                      <button
                        type="button"
                        className="group-drag-handle"
                        aria-expanded={expandedGroup === group.id}
                        aria-controls={`group-details-${group.id}`}
                        onClick={() =>
                          setExpandedGroup(
                            expandedGroup === group.id ? null : group.id,
                          )
                        }
                        draggable={isAdmin && !busy}
                        onDragStart={(event) => {
                          event.dataTransfer.setData(
                            'application/x-openframe-group',
                            group.id,
                          );
                          event.dataTransfer.effectAllowed = 'move';
                          setDragged({ type: 'group', id: group.id });
                        }}
                        onDragEnd={() => {
                          setDragged(null);
                          setDropTarget(null);
                        }}
                      >
                        <ChevronRight size={18} aria-hidden="true" />
                        <span>{group.name}</span>
                      </button>
                    </h2>
                    <span className="group-count">
                      {memberCount} {memberCount === 1 ? 'member' : 'members'}
                      {subgroupCount > 0 &&
                        ` · ${subgroupCount} ${subgroupCount === 1 ? 'subgroup' : 'subgroups'}`}
                    </span>
                  </div>
                  {expandedGroup === group.id && (
                    <div
                      id={`group-details-${group.id}`}
                      className="group-details"
                    >
                      <div className="group-details-heading">
                        <h3>Members &amp; location</h3>
                        {group.canManage && (
                          <button
                            disabled={busy}
                            onClick={() =>
                              void run(async () => {
                                const result = await api<{
                                  invitation: string;
                                }>(
                                  `/api/groups/${group.id}/invitation`,
                                  'POST',
                                );
                                setInvitation({
                                  value: result.invitation,
                                  group: true,
                                });
                              })
                            }
                          >
                            <Plus size={16} />
                            Invite member
                          </button>
                        )}
                      </div>
                      {group.canManage && (
                        <div className="account-inline-form">
                          <label>
                            Group location
                            <select
                              aria-label={`Group location for ${group.name}`}
                              value={group.parentId || ''}
                              disabled={busy || !isAdmin}
                              onChange={(event) => {
                                const parentId = event.target.value || null;
                                void run(async () => {
                                  await api(
                                    `/api/groups/${group.id}`,
                                    'PATCH',
                                    {
                                      parentId,
                                    },
                                  );
                                  await reload();
                                  await refresh();
                                  setNotice(
                                    'Group moved. Inherited access has been updated.',
                                  );
                                });
                              }}
                            >
                              <option value="">Top level</option>
                              {orderedGroups
                                .filter(
                                  ({ group: candidate }) =>
                                    candidate.canManage &&
                                    !isWithin(groups, candidate.id, group.id),
                                )
                                .map(({ group: candidate, depth: level }) => (
                                  <option
                                    key={candidate.id}
                                    value={candidate.id}
                                  >
                                    {indentedName(candidate.name, level)}
                                  </option>
                                ))}
                            </select>
                          </label>
                          {isAdmin && (
                            <form
                              className="account-inline-form"
                              onSubmit={(event) => {
                                const form = event.currentTarget;
                                const data = fields(event);
                                void run(async () => {
                                  await api(
                                    `/api/groups/${group.id}/members/${data.userId}`,
                                    'PUT',
                                    { role: 'member' },
                                  );
                                  form.reset();
                                  await reload();
                                  await refresh();
                                });
                              }}
                            >
                              <label>
                                Add existing user
                                <select
                                  name="userId"
                                  aria-label={`Add user to ${group.name}`}
                                  required
                                  defaultValue=""
                                  disabled={busy}
                                >
                                  <option value="" disabled>
                                    Select user
                                  </option>
                                  {users
                                    .filter(
                                      (entry) =>
                                        !entry.disabled &&
                                        !group.members.some(
                                          (person) => person.id === entry.id,
                                        ),
                                    )
                                    .map((entry) => (
                                      <option key={entry.id} value={entry.id}>
                                        {entry.name} ({entry.username})
                                      </option>
                                    ))}
                                </select>
                              </label>
                              <button disabled={busy}>Add user</button>
                            </form>
                          )}
                        </div>
                      )}
                      {group.members.map((person) => (
                        <div className="account-row" key={person.id}>
                          <div>
                            <strong>{person.name}</strong>
                            <span>{person.username}</span>
                          </div>
                          {person.accountRole === 'admin' ? (
                            <span className="badge green">
                              Group admin · Admin account
                            </span>
                          ) : group.canManage ? (
                            <div className="account-actions">
                              <select
                                aria-label={`Role for ${person.username}`}
                                value={person.role}
                                disabled={busy}
                                onChange={(e) => {
                                  const role = e.target.value;
                                  void run(async () => {
                                    await api(
                                      `/api/groups/${group.id}/members/${person.id}`,
                                      'PUT',
                                      { role },
                                    );
                                    await reload();
                                  });
                                }}
                              >
                                <option value="member">Member</option>
                                <option value="admin">Group admin</option>
                              </select>
                              <button
                                title={`Remove ${person.username}`}
                                aria-label={`Remove ${person.username}`}
                                disabled={busy}
                                onClick={() =>
                                  void run(async () => {
                                    await api(
                                      `/api/groups/${group.id}/members/${person.id}`,
                                      'PUT',
                                      { role: 'remove' },
                                    );
                                    await reload();
                                    await refresh();
                                  })
                                }
                              >
                                <X size={16} />
                              </button>
                            </div>
                          ) : (
                            <span>
                              {person.role === 'admin'
                                ? 'Group admin'
                                : 'Member'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              ),
            )}
          </div>
        </section>
      </TabsContent>
      <Dialog
        open={!!credentials}
        onOpenChange={(open) => !open && setCredentials(null)}
      >
        <DialogContent className="of-modal">
          <DialogTitle>User created</DialogTitle>
          <DialogDescription>
            {credentials?.name} can sign in now. This password is shown once.
            Share these credentials privately.
          </DialogDescription>
          <label>
            Username
            <input
              readOnly
              value={credentials?.username || ''}
              onFocus={(event) => event.target.select()}
            />
          </label>
          <label>
            Generated password
            <input
              aria-label="Generated password"
              readOnly
              autoComplete="off"
              spellCheck={false}
              value={credentials?.password || ''}
              onFocus={(event) => event.target.select()}
            />
          </label>
          <div className="account-actions">
            <button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  if (credentials) {
                    await copyText(credentials.password);
                    setNotice('Password copied.');
                  }
                })
              }
            >
              <Copy size={16} />
              Copy password
            </button>
            <button className="primary" onClick={() => setCredentials(null)}>
              Done
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!invitation}
        onOpenChange={(v) => {
          if (!v) setInvitation(null);
        }}
      >
        <DialogContent className="of-modal">
          <DialogTitle>
            {invitation?.group ? 'Group invitation' : 'Password invitation'}
          </DialogTitle>
          <DialogDescription>
            Valid for 24 hours and one use. Share privately with the recipient.
          </DialogDescription>
          <label>
            {invitation?.group ? 'Invitation code' : 'Set-password link'}
            <input
              readOnly
              value={
                invitation
                  ? invitation.group
                    ? invitation.value
                    : `${location.origin}/login#activate=${invitation.value}`
                  : ''
              }
              onFocus={(e) => e.target.select()}
            />
          </label>
          <button
            onClick={() =>
              void run(async () => {
                if (invitation) {
                  await copyText(
                    invitation.group
                      ? invitation.value
                      : `${location.origin}/login#activate=${invitation.value}`,
                  );
                  setNotice('Invitation copied.');
                }
              })
            }
          >
            <Copy size={16} />
            Copy
          </button>
        </DialogContent>
      </Dialog>
      <UserAccessDialog
        selected={selectedUser}
        currentUser={user}
        groups={groups}
        sites={sites}
        onClose={() => setSelectedUser(null)}
        onDelete={(account) => {
          setSelectedUser(null);
          setError('');
          setDeletingUser(account);
        }}
        onChanged={async () => {
          await reload();
          await refresh();
        }}
      />
      <AlertDialog
        open={!!deletingUser}
        onOpenChange={(open) => !open && !busy && setDeletingUser(null)}
      >
        <AlertDialogContent className="of-modal">
          <AlertDialogTitle>Delete {deletingUser?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the account, memberships, invitations and
            direct access grants, signs out its sessions, and revokes its feed
            API keys. Content is preserved and its personal ownership transfers
            to you. Assign another group admin first if this user is the only
            one.
          </AlertDialogDescription>
          <div className="dialog-actions">
            <button disabled={busy} onClick={() => setDeletingUser(null)}>
              Cancel
            </button>
            <button
              className="danger"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await api(`/api/users/${deletingUser!.id}`, 'DELETE');
                  await reload();
                  await refresh();
                  setDeletingUser(null);
                  setNotice('User deleted. Content has been preserved.');
                })
              }
            >
              Delete user
            </button>
          </div>
          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </Tabs>
  );
}

type UserResource = Resource & {
  direct: boolean;
  owner: boolean;
  viaGroups: string[];
  effective: boolean;
  permission?: 'view' | 'edit' | null;
  directPermission?: 'view' | 'edit' | null;
  readOnly: boolean;
};
function UserAccessDialog({
  selected,
  currentUser,
  groups,
  sites,
  onClose,
  onChanged,
  onDelete,
}: {
  selected: User | null;
  currentUser: User;
  groups: Group[];
  sites: StoreOption[];
  onClose: () => void;
  onChanged: () => Promise<void>;
  onDelete: (account: User) => void;
}) {
  const [resources, setResources] = useState<UserResource[]>([]);
  const [account, setAccount] = useState<User | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [section, setSection] = useState('account');
  useEffect(() => {
    setAccount(selected);
    setError('');
    setResources([]);
    setQuery('');
    setKind('all');
    setSection('account');
    if (!selected) return;
    let current = true;
    api<UserResource[]>(`/api/users/${selected.id}/access`)
      .then((items) => {
        if (current) setResources(items);
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [selected]);
  async function change(action: () => Promise<void>) {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await action();
      await onChanged();
      setResources(
        await api<UserResource[]>(`/api/users/${selected.id}/access`),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={!!selected} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="of-modal user-access-modal">
        <DialogTitle>Access for {selected?.name}</DialogTitle>
        <DialogDescription>
          Manage this user&apos;s role, group memberships, and content access.
        </DialogDescription>
        {error && (
          <p role="alert" className="inline-error">
            {error}
          </p>
        )}
        {account && (
          <Tabs
            className="user-access-tabs"
            value={section}
            onValueChange={(value) => {
              setSection(String(value));
            }}
          >
            <TabsList
              className="account-tabs"
              aria-label="User access sections"
              activateOnFocus
            >
              <TabsTrigger value="account">Account</TabsTrigger>
              <TabsTrigger value="groups">Groups</TabsTrigger>
              <TabsTrigger value="stores">Stores</TabsTrigger>
              <TabsTrigger value="content">Content</TabsTrigger>
            </TabsList>
            <TabsContent value="account" className="user-access-panel">
              <div className="user-account-summary">
                <strong>{account.name}</strong>
                <span>
                  {account.username}
                  {account.disabled ? ' · Disabled' : ''}
                </span>
              </div>
              <label>
                Account role
                <select
                  aria-label="Account role"
                  value={account.role}
                  disabled={busy || account.id === currentUser.id}
                  onChange={(event) => {
                    const role = event.target.value;
                    void change(async () => {
                      await api(`/api/users/${account.id}`, 'PATCH', { role });
                      setAccount({ ...account, role });
                    });
                  }}
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
              {account.role === 'admin' && (
                <p className="muted">
                  Admins have access to all content and account settings.
                </p>
              )}
              {account.id === currentUser.id && (
                <p className="muted">
                  Your own admin role cannot be changed here.
                </p>
              )}
              <p className="muted">
                Use Groups to manage memberships, or Content to review access to
                slides, playlists, screens, media, and folders.
              </p>
              {account.id !== currentUser.id && (
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => onDelete(account)}
                >
                  Delete user
                </button>
              )}
            </TabsContent>
            <TabsContent value="groups" className="user-access-panel">
              <h3>Group memberships</h3>
              <p className="muted">
                Choose a direct membership for each group. Changes save
                immediately. Removing membership keeps inherited access. Admin
                accounts retain unrestricted access independently of their
                direct memberships.
              </p>
              {!groups.length && (
                <p className="account-empty">No groups yet.</p>
              )}
              {orderedTree(groups).map(({ item: group, depth }) => {
                const direct = group.members.find(
                  (person) => person.id === account.id,
                );
                const inherited = groups.some(
                  (parent) =>
                    parent.id !== group.id &&
                    parent.members.some((person) => person.id === account.id) &&
                    isWithin(groups, group.id, parent.id),
                );
                return (
                  <div
                    className="account-row user-membership-row"
                    key={group.id}
                    style={{ paddingLeft: Math.min(depth, 4) * 12 }}
                  >
                    <div>
                      <strong>{group.name}</strong>
                      {account.role !== 'admin' && (
                        <span>
                          {direct
                            ? `Direct membership${inherited ? ' · Also inherited' : ''}`
                            : inherited
                              ? 'Has inherited access'
                              : 'No membership'}
                        </span>
                      )}
                    </div>
                    <div className="account-actions">
                      {account.role === 'admin' && (
                        <span className="badge green">
                          Admin · Unrestricted
                        </span>
                      )}
                      <label>
                        Direct membership
                        <select
                          aria-label={`Membership in ${group.name}`}
                          value={
                            direct?.directRole ??
                            (account.role === 'admin' ? '' : direct?.role) ??
                            ''
                          }
                          disabled={busy || !!account.disabled}
                          onChange={(event) => {
                            const role = event.target.value || 'remove';
                            void change(async () => {
                              await api(
                                `/api/groups/${group.id}/members/${account.id}`,
                                'PUT',
                                { role },
                              );
                            });
                          }}
                        >
                          <option value="">No direct membership</option>
                          <option value="member">Member</option>
                          <option value="admin">Group admin</option>
                        </select>
                      </label>
                    </div>
                  </div>
                );
              })}
            </TabsContent>
            <TabsContent value="stores" className="user-access-panel">
              <h3>Store access</h3>
              <p className="muted">
                Tick every store this person works in. This adds or removes
                their direct membership in the store&apos;s access group. Users
                with two or more stores get a store selector at the bottom left
                of the sidebar.
              </p>
              {account.role === 'admin' && (
                <p className="muted">
                  Admins already have access to every store; use Home mode for a
                  focused view.
                </p>
              )}
              {!sites.filter((site) => !site.archivedAt).length && (
                <p className="account-empty">No stores yet.</p>
              )}
              {sites
                .filter((site) => !site.archivedAt)
                .map((site) => {
                  const group = groups.find(
                    (item) => item.id === site.accessGroupId,
                  );
                  const direct = group?.members.find(
                    (person) => person.id === account.id,
                  )?.directRole;
                  return (
                    <div className="account-row" key={site.id}>
                      <div>
                        <strong>
                          {site.siteNumber} · {site.name}
                        </strong>
                        <span>
                          {group
                            ? `Access group: ${group.name}${
                                direct === 'admin' ? ' · Group admin' : ''
                              }`
                            : 'Set an access group under Settings → Data feeds → Sites first'}
                        </span>
                      </div>
                      <label className="account-actions">
                        <input
                          type="checkbox"
                          aria-label={`Access to store ${site.siteNumber} ${site.name}`}
                          checked={!!direct}
                          disabled={
                            busy ||
                            !!account.disabled ||
                            !group ||
                            account.role === 'admin'
                          }
                          onChange={(event) => {
                            const role = event.target.checked
                              ? 'member'
                              : 'remove';
                            void change(async () => {
                              await api(
                                `/api/groups/${group!.id}/members/${account.id}`,
                                'PUT',
                                { role },
                              );
                            });
                          }}
                        />
                        Assigned
                      </label>
                    </div>
                  );
                })}
            </TabsContent>
            <TabsContent value="content" className="user-access-panel">
              <div className="user-content-filters">
                <h3>Content access</h3>
                <p className="muted">
                  Direct grants are separate from access through groups or
                  ownership.
                </p>
                <div className="account-inline-form">
                  <label>
                    Content type
                    <select
                      value={kind}
                      onChange={(e) => setKind(e.target.value)}
                    >
                      <option value="all">All content</option>
                      <option value="device">Screens</option>
                      <option value="slide">Slides</option>
                      <option value="playlist">Playlists</option>
                      <option value="asset">Media</option>
                      <option value="folder">Folders</option>
                      <option value="data-feed">Data feeds</option>
                    </select>
                  </label>
                  <label>
                    Find content
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                </div>
              </div>
              {!resources.some(
                (item) =>
                  (kind === 'all' || item.kind === kind) &&
                  item.name.toLowerCase().includes(query.toLowerCase()),
              ) && <p className="account-empty">No matching content.</p>}
              {(
                [
                  'slide',
                  'playlist',
                  'device',
                  'asset',
                  'folder',
                  'data-feed',
                ] as const
              )
                .filter((type) => kind === 'all' || kind === type)
                .map((type) => {
                  const matches = resources.filter(
                    (item) =>
                      item.kind === type &&
                      item.name.toLowerCase().includes(query.toLowerCase()),
                  );
                  if (!matches.length) return null;
                  const titles = {
                    slide: 'Slides',
                    playlist: 'Playlists',
                    device: 'Screens',
                    asset: 'Media',
                    folder: 'Folders',
                    'data-feed': 'Data feeds',
                  };
                  return (
                    <section className="user-content-section" key={type}>
                      <h4>{titles[type]}</h4>
                      {matches.map((item) => (
                        <div
                          className="account-row"
                          key={`${item.kind}:${item.id}`}
                        >
                          <div>
                            <strong>{item.name}</strong>
                            <span>
                              {item.kind} ·{' '}
                              {account.role === 'admin'
                                ? 'Admin access'
                                : item.owner
                                  ? 'Owner'
                                  : item.viaGroups.length
                                    ? `Through groups: ${item.viaGroups.join(', ')}`
                                    : item.readOnly
                                      ? 'Visible through shared content (read-only)'
                                      : item.direct
                                        ? 'Direct access'
                                        : 'No access'}
                              {account.role !== 'admin' &&
                              item.permission &&
                              ['slide', 'playlist'].includes(item.kind)
                                ? ` (${item.permission === 'edit' ? 'Edit' : 'View'})`
                                : ''}
                            </span>
                          </div>
                          {item.direct &&
                            ['slide', 'playlist'].includes(item.kind) && (
                              <label>
                                Direct permission
                                <select
                                  aria-label={`Direct permission for ${item.name}`}
                                  disabled={
                                    busy ||
                                    account.role === 'admin' ||
                                    !!account.disabled
                                  }
                                  value={item.directPermission || 'edit'}
                                  onChange={(event) => {
                                    const permission = event.target.value;
                                    void change(async () => {
                                      await api(
                                        `/api/access/${item.kind}/${item.id}`,
                                        'POST',
                                        { userId: account.id, permission },
                                      );
                                    });
                                  }}
                                >
                                  <option value="view">View</option>
                                  <option value="edit">Edit</option>
                                </select>
                              </label>
                            )}
                          <label className="direct-access-toggle">
                            <input
                              type="checkbox"
                              aria-label={`Direct access to ${item.name}`}
                              checked={account.role === 'admin' || item.direct}
                              disabled={
                                busy ||
                                !!account.disabled ||
                                account.role === 'admin' ||
                                item.owner
                              }
                              onChange={(event) => {
                                const remove = !event.target.checked;
                                const previous = resources;
                                setResources((items) =>
                                  items.map((entry) =>
                                    entry.kind === item.kind &&
                                    entry.id === item.id
                                      ? { ...entry, direct: !remove }
                                      : entry,
                                  ),
                                );
                                void change(async () => {
                                  try {
                                    await api(
                                      `/api/access/${item.kind}/${item.id}`,
                                      'POST',
                                      { userId: account.id, remove },
                                    );
                                  } catch (error) {
                                    setResources(previous);
                                    throw error;
                                  }
                                });
                              }}
                            />
                            {account.role === 'admin'
                              ? 'Unrestricted admin access'
                              : 'Direct access'}
                          </label>
                        </div>
                      ))}
                    </section>
                  );
                })}
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
