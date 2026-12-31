# Users and groups

Admins open **Users & Groups** in the sidebar. This page is visible only to admins. The built-in `admin` account is hidden from user and group listings; it remains available for sign-in and recovery. Named admin accounts remain visible. Each person signs in with their own username and password. Everyone changes their own password under **My account**: select your name at the bottom of the sidebar.

Select **Log in** on the public homepage, or bookmark `/dashboard` for the management workspace. Existing `/app` links still work. A valid session opens the workspace directly without asking for a password again.

## Staying signed in

Sign-ins last 30 days. Authenticated activity renews the session back to 30 days, at most once a day, so a regularly used account stays signed in. Both the persistent browser cookie and the server's saved session are renewed together. Existing unexpired user sessions receive the longer duration on their next authenticated visit; expired sessions require sign-in.

Sessions survive normal browser restarts and server restarts/upgrades that retain the data volume. Private browsing or clearing site cookies removes the saved sign-in. Use **Sign out** on shared computers. Signing out revokes that browser's session; a password change revokes other sessions, a password reset revokes existing sessions, and disabling an account blocks access immediately. An idle session expires 30 days after its last renewal.

## First sign-in

Each fresh installation automatically creates `admin` with its own cryptographically random, 32-character password before the server accepts connections. For Docker, read it with `docker compose logs openframe`; for a local server, read the startup terminal output. Sign in and change it under **My account** (select your name at the bottom of the sidebar). No account database or reusable password is bundled with the source or container image.

The password is printed only at creation; only its salted hash is saved to SQLite. Protect startup logs, which may retain that initial password. Restarts and upgrades never regenerate existing credentials or add an extra seeded account. A genuinely empty data volume creates a new independent installation; copying an existing volume copies its accounts. If the initial log is lost, use the local recovery command below with an unused username.

## Add a user

1. As an admin, select **Users**, enter the person's name and a unique username, then select **Add user**.
2. The pop-up displays the username and a cryptographically random 12-character password. Copy and share these credentials privately; the password is shown once and only its salted hash is stored.
3. The user can sign in immediately and change their password under **My account**. No email service is required.

Use **Password invitation** to issue a replacement or reset link. Issuing it replaces earlier invitations; accepting it changes the password and signs out existing sessions. **Disable** immediately blocks a user's sessions and invitations. A group's last active admin must be replaced before being disabled.

Everyone changes their password under **My account**, opened by selecting their name at the bottom of the sidebar. Both require the current password. Other sessions are signed out. Passwords are stored as salted scrypt hashes; invitation and session tokens are stored as hashes. There is no MFA or automated email recovery.

Admins can **Disable** an account temporarily or select **Delete** to remove it permanently after confirmation. Deletion signs out its sessions, removes invitations, direct memberships and user grants, and revokes feed and application API keys created by that user. Content and publications are preserved; personal ownership transfers to the admin performing deletion. The built-in admin and your current account cannot be deleted. Assign another active direct group admin before deleting a group’s only administrator.

## Groups

Only global admins can create groups, including subgroups. Choose a parent group when creating a subgroup. Global admins automatically administer every group without being added as ordinary members; their access cannot be removed or reduced through group or content sharing controls. Demoting an account removes this implicit access, while any explicit memberships remain. Global admins add existing accounts with **Add existing user**. The admin page does not show a Join form, since global admins already have unrestricted access. Existing one-use, 24-hour group invitation codes and the group-join API remain supported. Group admins can promote direct members, demote group admins, and remove direct members. An existing direct group admin cannot be removed or disabled until another direct group admin is assigned. Global admins can manage every group even without a direct membership.

Groups form a hierarchy. Slides and playlists shared with a group can be viewed by its ancestors and descendants; siblings do not inherit access to each other. For example, Group A's master slides are visible to Groups B and C below it. Content managed by B is also visible to A, but not to sibling C. This does not add direct memberships. Screen and media grants retain their existing downward-only inheritance.

Global admins can select **Add existing user** on a group without generating an invitation. Users are not draggable. In **Users**, click a person's name, then use **Account**, **Groups**, and **Content** to edit their role, direct group memberships, and individual content grants. These tabs remain visible while each panel scrolls. Content has search and a type filter. Arrow keys and Home/End navigate the tabs. Every group has a **Direct membership** selector: **No direct membership**, **Member**, or **Group admin**. Changes save immediately. Inherited access is labeled separately and remains when a direct membership is removed. The content access editor groups items under Slides, Playlists, Screens, Media, and Folders and identifies group access, ownership, and read-only media access separately. Named admin accounts have editable direct memberships alongside **Admin · Unrestricted** status. Changing direct membership never reduces their automatic admin access. Removing a direct grant or direct membership does not override another source of access. Admins have access to all content; regular users receive only their owned, assigned, or group content. You cannot disable or demote your own admin account, and the server retains at least one active admin.

### View and Edit

For slides and playlists, **Manage access** offers a **Managing group** and separate **View** / **Edit** grants. Direct members of the managing group can edit; inherited access is View only, regardless of a group's grant being Edit. A direct Edit grant to a user or a group they directly belong to can elevate access. Admins always have unrestricted access.

Without a managing group, the original creator remains the personal owner and can edit. Assigning a managing group replaces this ownership-based editing permission; being the original creator no longer overrides that group. The managing group, personal owner, or global admin controls sharing and management. An explicit Edit recipient can edit content but cannot change its managing group or grant access.

View permits browsing, previewing, and using slides in editable playlists. It blocks content edits, deletion, publishing, moving, and tagging. Published playlists can be forked by viewers who want local changes. All mutation endpoints enforce these rules on the server.

Existing direct grants retain Edit permission on upgrade. Their inherited hierarchy access becomes View. New grants default to View. Existing ownership, sessions, publications, and player tokens are preserved. Configure a managing group on existing items when you want that group to control editing, and review old direct Edit grants if they should become View.

Removing a membership or grant removes only that source of access. Ownership, management, other groups, and direct assignments can still provide access. See [linked playlists and library organization](linked-playlists.md).

## Screen assignments and sharing

On a slide, hover or focus **Tags** or **Access** for a preview of up to five entries and a remaining count; click **Tags** to edit tags or **Access** to manage sharing. View-only slides allow tag inspection. On playlists, screens, and media, select **Manage access** to open access settings. Media has a labeled access footer; playlists and screens have a button beside their other controls. Use the separate **Groups** and **Users** dropdowns; only admins can assign individual users. Access summaries identify current group grants and directly assigned users who do not already inherit access through a granted group. Outside the Slides hover preview, at most two access tags appear, with a **+N more** control opening the full access dialog; compact Media cards show one tag. When both groups and direct users are present, the standard summary includes one of each. The dialog keeps its separate grant dropdowns above a scrollable list of existing Groups and Users, with full group paths and named removal controls. Admin access is automatic and does not require a grant. For individual user access to content, click a user under **Users & Groups > Users**. Users & Groups contains Groups and Users. Select **New user** or **New group** to add one in a dialog.

- Admins can assign screens and other resources to individual users or groups.
- Personal owners and direct managing-group members can share with groups they belong to. Only global admins assign individual users.
- For **slides**, those authorized sharers can also choose parent groups of
  their own memberships. The slide keeps its original managing group. Sharing
  with a parent makes it viewable by that group and its subgroups; View remains
  the default, with Edit available when deliberately selected. This does not
  permit sharing someone else's inherited/read-only slide, or sharing to an
  unrelated sibling group or organization. Other resource types keep their
  existing sharing rules.
- New content is private to its creator until shared. Legacy content and newly enrolled screens are initially visible only to admins.
- Sharing a screen also shares its current playlist and slides. Images attached to accessible slides or published playlists/screens appear as **Read-only** unless the recipient also has direct media access. Published images remain visible even after they are removed from the live draft. Recipients can view and pick those images, but cannot rename, retag, move, delete, or manage access to them. Sharing a folder includes direct access to its current images; sharing an individual image does not share its siblings.
- Sharing is an explicit grant, not a live folder rule. Share newly referenced slides or playlists with the resource owner and the same recipients before adding them to a shared playlist or screen. The server rejects references whose owner or recipients cannot access them, including every descendant of a group audience. A slide shared only with subgroup B cannot be added to a Group A playlist visible to sibling C until its viewing access is expanded. Attached images receive derived read-only access without a separate grant.
- Removing a grant from a screen or playlist does not revoke grants on its contents. Remove those separately when appropriate. Access can also come from ownership, another group, or a direct assignment.

Read-only media can be reused in a slide you can edit. That new slide supplies its own media-view reference, which remains until removed; revoking the original share does not remove copies or other accessible references.

Only admins can pair/revoke screens, manage the VPN inventory, or export setup bundles. Assigned users can edit their screens, select accessible playlists, queue refresh/reboot commands, and reveal those screens' recovery Wi-Fi credentials. Player bearer-token authentication and offline playback are unchanged.

## Upgrade and recovery

Back up the complete data directory before upgrading. Existing `superadmin` roles migrate to `admin`; existing usernames (including a username of `superadmin`), passwords, and user sessions are preserved. Fresh installations create the username `admin`. When migrating a much older installation that used a shared password, that password becomes the `admin` account password; its anonymous legacy sessions are signed out. Existing media, slides, publications, and player credentials are preserved. Account tables are added to the existing SQLite database.

To create an additional admin from a trusted local server terminal:

```sh
node scripts/create-admin.mjs admin
```

For Docker Compose (replace the service name if customized):

```sh
docker compose exec openframe node scripts/create-admin.mjs admin
```

The command uses `DATA_DIR`, refuses an existing username, and prints a randomly generated password once. Store it securely. It never resets an existing account. Use the new account to issue a password invitation if an existing administrator is locked out.

Rolling back to a release without user management removes these access protections. Restore the matching pre-upgrade data backup and server version together; do not run an old server against the upgraded database.

The sidebar footer shows the signed-in name beside the version and sign-out control. Hover or focus a slide’s **Live** badge to see the published playlists assigned to online screens that make the slide live.

Folders on Slides, Playlists, and Media are shared navigation metadata: all signed-in users can see every folder and its nesting, but only global admins can create, edit, reparent, delete, or manage access to folders. Legacy folder owners and Edit recipients no longer have folder management permission. Users can move their editable content into any existing folder; private and inherited read-only contents stay protected. No existing folder, content record, or grant is deleted by this policy change.

Admins other than the built-in `admin` account can optionally choose a [home store/group](home-workspace.md) and switch between Home and Admin modes. Leaving the preference unset preserves the current workspace.

## Multiple stores per user

A store's access is its **access group** (set under Settings → Sites). To let someone work in several stores, open their entry under **Users**, choose the **Stores** tab and tick each store. This adds or removes their direct membership in that store's access group, exactly like the **Groups** tab, and changing it never alters their other groups or content grants. Admins already see every store and use [Home mode](home-workspace.md) instead.

A regular user assigned to two or more stores sees a **Store** selector at the bottom left of the sidebar, where admins see the Home/Admin switch. **All my stores** shows everything they can access; choosing one store focuses slides, playlists, screens and data feeds on it (plus shared ancestor templates), and new slides/playlists are managed by that store's group. The choice is remembered per user in the current browser. Under the selector, **Make this my home store** saves the chosen store as their home, so they start there every time they sign in on any device; with **All my stores** selected the same button clears it. Users with one store or none see no selector and no change.

`GET /api/auth` includes `user.stores` (`siteId`, `groupId`, `label`) and `user.home` (their saved home store, or `null`) for regular users; `PATCH /api/account/home` with `{ "siteId": "…" | null }` saves or clears it and only accepts one of their stores. `user.stores` lists active stores whose access group, or an ancestor of one of their groups, they belong to. The selector and home store are view preferences only; server authorization is unchanged.

## View-only items

When someone can see a slide, playlist, screen or media item but cannot change it, its **Tags** and **Access** controls are hidden; it shows **View only** instead. **Access** is also hidden from people who can edit an item but are not allowed to share it (its owner, managing group and admins can). The library includes `canShare` on every item.

## Slide, playlist and screen history

Signed-in admins see a **History** button in the header of **Slides**, **Playlists** and **Screens**, and a history icon on each slide, playlist and screen. The header button covers every item of that type; an item's icon scopes it to that item. Entries show who did it and when, newest first, in US Central time (for example "Dec 3, 2026, 11:24 AM CST"), regardless of the viewer's device settings. Publish times, screen heartbeats, API key dates and the Settings audit log use the same zone and format.

- **Slides:** created, edited, deleted, shared, made public, and added to or removed from a playlist.
- **Playlists:** created, renamed, deleted, published, shared, and which slides were added or removed (or reordered).
- **Screens:** enrolled, renamed, approved, moved to a store, playlist changed, blanked, refresh/restart queued, shared and removed.

Rapid consecutive edits by one person (such as autosaves) within ten minutes are merged into one line. History starts when this version is installed and is read from the existing audit log, so full detail, and **Restore**, remain under Settings → Audit & history (the full UTC time is on hover). Non-admin users cannot see it. API: `GET /api/audit/history?kind=slide|playlist|device&id=&before=` (admin only); `GET /api/audit/slides` remains for compatibility.

## Public slides

On **Slides**, a slide's owner (or its managing group, or an admin) sees a **Public** On/Off switch on the card. Turning it on makes the slide visible to every signed-in user, who can preview it and add it to their own playlists; its images become read-only for them as with any shared slide. Public slides stay **View only** for everyone else: they cannot edit, delete, move or re-share it, and published playlists can still be forked. Turning it off makes it private again and others stop seeing it in their library; check playlists of other people that use it before unpublishing. "Public" means everyone with an OpenFrame account, not anonymous visitors on the internet. A public slide appears for everyone regardless of its groups or access settings, including when a user has picked one store or an admin is in Home mode. Changes appear in the slide's history. API: `PUT /api/slides/:id/public` with `{ "public": true|false }`; the library's `isPublic` and `canShare` fields show state and permission.
