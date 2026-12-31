# OpenFrame user guide

## First playlist

The playlist's Add slides tab supports search, folder/tag filters, and name/recently updated sorting. Its filters and scroll position stay in place when switching tabs. It shows a scrolling grid of previews with each slide's proportions and readable names. Scroll within the grid to browse a large library. Slides already included are marked **In playlist**, including their entry count when repeated. Adding another copy requires confirmation; Cancel leaves the playlist unchanged. Existing repeated entries remain supported and can have independent durations and schedules.

1. Create a slide. New slides have a white background; change it with the Background color swatch in the editor header. Add text, images, a clock, a count-up/countdown widget, or [NWS weather](weather.md). Weather supports US ZIP lookup, current observations or a six-hour forecast, and offline weather icons. Choose **Forecast card** for full-width hourly rows that fill an existing card; this layout needs player **0.15.5+**. Matching locations share server requests and cached player snapshots; no API key is needed.
2. Drag layers on the canvas or resize photos with the four corner handles. Proportions stay locked unless disabled in Properties. Select a text box to drag the square handle at its bottom-right corner and change its width and height (with Auto fit on, the text scales to the new box). The Text toolbar groups font, size, Auto fit, Bold/Italic/Underline, text color (the A swatch), line spacing and left/center/right alignment icons, and Properties offers top/middle/bottom alignment. With Image fit set to Fill, choose Adjust crop to drag the photo inside its frame. Zoom and horizontal/vertical sliders adjust the crop without changing the source file. Reset crop restores the centered, unzoomed view. Save the slide.
3. Create a playlist, add slides, choose durations, and reorder them with the arrows. Choose Cut, Fade, Slide left, or Slide right under Transition; animated transitions have an adjustable duration.
4. Publish the playlist. Publishing stores its order, timing, schedule, and transition. The editor footer has three buttons: **Preview** (choose **Save draft and preview** or **Preview published**), **Save draft**, which keeps playlist edits off screens, and **Publish playlist**. The header shows the total run time and how many screens play the playlist. Drag a slide row by its handle to reorder it (the arrow buttons still work for keyboard use). On wide screens the sequence and the slide library sit side by side; drag a slide from the library onto the sequence, or click it, to add it. The library distinguishes Draft, Published, and Unpublished changes and shows the last publication time. Saving an included slide updates its published content automatically; the editor shows a **Live on N playlists** note beside the slide name (hover it for the affected playlists and screens) and keeps one **Save** button. Playlist order, timing, and settings still require republishing.
5. Pair a player using its displayed code, then assign the published playlist in Screens.

After you sign in, **Home** shows how many screens are connected, offline, or awaiting approval (click a count to open Screens filtered to it), a **Needs attention** list (screens to approve, offline screens, screens without a playlist, playlists with unpublished changes or paused fork syncs), recent slide and playlist changes, and what each screen is playing. `/dashboard` itself still opens Slides, so existing bookmarks keep working.

Screens awaiting approval are pinned to the top with an **Approve** button; the rest stay ordered by name (with numeric names sorted naturally) as heartbeats arrive. The Connected, Offline and Awaiting approval cards above the list filter it; click the active card again to show every screen. Each screen is one compact row with its playlist, rotation and blank-screen controls. Click a screen's name to rename it; **Transfer site**, **Manage access**, **Refresh content**, **Restart player**, **History** and **Revoke screen** are in its **⋯ More actions** menu. Choose **List view** or **Grid view**; the choice is remembered in this browser. Screens supports naming, assignment, last-seen status, rotation, a black display, refresh, restart, and credential revocation. Open **Details** for player IDs, version, playlist revision, and playback diagnostics. Recovery Wi-Fi controls appear only after a capable player reports its recovery-service status; Android players do not report that capability. Closing Details hides revealed recovery credentials. Changes normally reach a connected player within 15 seconds, plus download time. Online status means a recent agent heartbeat, not proof that a physical monitor is working.

Choose **Screens > Add screen** for an already running player, Android TV, or Raspberry Pi/Linux installation. An already running player takes you to pairing. Android setup links to the APK and shows the server address. Raspberry Pi/Linux opens the configuration builder, which shows installation, pairing, and assignment steps after download. Under **Screen setup > Advanced setup**, import WireGuard clients, track available/allocated configurations, and download a per-screen ZIP with server, optional VPN, first-boot Wi-Fi, and Cloudflare Access settings. Secrets are encrypted on the server; downloaded bundles are private plaintext files. See the [setup builder guide](screen-setup.md) before copying files onto an SD card. Normal pairing approval is still required.

When leaving an edited slide or playlist, choose Save and continue, Discard changes, or Keep editing. Save and continue waits for a successful save; a failed save leaves the editor open. This covers the editor Back action, browser Back from the editor, closing the playlist editor, and same-window links. Reloading, closing a tab, or entering another address uses the browser's native unsaved-changes warning; browsers do not permit a custom Save button there. Cancel that warning and save in the editor first. Saving a playlist draft does not publish it.

Counters automatically count down to future targets and count up from past targets; there is no direction selector. An optional Goal message replaces the entire counter at the target and stays visible instead of counting up afterward. Leave it empty for normal automatic counting. Choose seconds, minutes, hours, or days as the granularity. Count up shows complete elapsed units; count down rounds remaining units up. A day is 24 hours, not a calendar-day boundary. Prefix and suffix fields add plain text around the number and optional unit label. Clock and counter widgets have four corner resize handles; auto-sizing fits the complete text or goal message into the resized box. The editor accepts local time and stores an explicit UTC timestamp; players need a correct system clock, including after an offline reboot. Existing Pis need the updated complete `player/web` directory for this behavior, including automatic handling of legacy counters and goal messages.

Images are decoded, resized to at most 1920 pixels per dimension, and stored as WebP. Upload limit: 15 MB, with no input megapixel restriction. Text is rendered as text, never as executable HTML.

Videos can be uploaded from Media or **Add media** in the slide editor. Choose Economy (720p) or Quality (1080p) before uploading MP4, MOV, or WebM, up to 100 MiB and 60 seconds. The server creates a silent H.264 playback file and a poster; original files are not retained. Each slide can contain one video, which loops for that item's playlist duration. Library/editor previews stay still; playlist preview plays video. Transitions involving video use Cut. Updated players download complete clips once and play locally, including offline. Upgrade players before publishing video playlists; see [cached video and acceptance](video-support.md).

**Settings**, including Data feeds, Stock quotes, and Fonts, is available only to admins. Admins can upload WOFF2, WOFF, TTF, or OTF custom fonts (up to 10 MB each). Select a built-in or custom family under **Appearance** in the slide editor. A font in use by a saved slide or published playlist cannot be removed. Published screens download the font with the playlist and keep it available offline.

## Home overview

Signing in opens **Home**. It counts screens by state, lists what needs attention (screens awaiting approval, offline screens, screens without a playlist, fork sync errors, and playlists with unpublished changes), shows recent changes, and lists what is playing on each screen. Select a count to open Screens filtered to that state.

## Search everything

Press **Ctrl K** (or **⌘ K** on a Mac), or select **Search** at the top of the sidebar, to search slides, playlists, screens, and media by name. Use the arrow keys and **Enter** to open a result.

## Finding slides, playlists, and screens

Each library page has name search, an indented **Group** filter, and a **Status** filter. On phones, choose **Filters** to expand Group and Status; the button shows how many of those filters are active. Search and the results count remain visible when filters are collapsed. Combine them to narrow a large workspace. Selecting a parent group includes resources shared directly with it or any descendant group; selecting a child narrows to that branch. Group filters follow the resource’s managing group and Manage Access grants. Slides and playlists also include content inherited from the selected group’s ancestors. **No visible group** finds resources with no sharing to a group you can see. Filters only narrow resources you already have permission to access.

Slides can be filtered by connected-screen assignment, playlists by Published, Unpublished changes, or Draft, and screens by Connected, Offline, or Awaiting approval. A connection is a recent player heartbeat. The screen row separately reports playing, preparing, blanked, empty, errors, and waiting for publication/sync based on player telemetry; connection alone does not verify a physical display. Screen summary counts follow the filtered results. **Showing X of Y** reports matches and the accessible total. **Clear filters** resets search and filters on the current page, keeping the chosen folder. Section URLs preserve search, group, status, folder, and tag selections through reload and browser Back. Mobile navigation closes after selecting a section. Media uses the same search/filter/count/sort/view arrangement, with **Upload** in the page header.

## Organize slides and playlists

Slide cards have compact **Tags** and **Access** controls. Hover or focus either for a preview, then click to edit tags or manage access in a popup. Slides and Playlists each have their own nested folders and tags, using the same folder sidebar as Media. **All slides** or **All playlists** shows the entire library; **Unfiled** shows items without a folder. Click a folder to include it and its subfolders, and use the chevrons to expand or collapse branches. All signed-in users see the same folders, including empty folders. Only admins see **New folder** and **Edit folder**, or can rename, delete, and move folders. Users can move items they can edit into any folder. Drag a slide thumbnail or playlist title onto a folder to move it; drag onto **Unfiled** to move it out. Admins can drag folders into another folder to nest them, or onto **All slides/All playlists** to return them to the top level. On phones, open the folder picker to see the same tree. The Edit folder and Move / tag forms provide the same options on touch devices and keyboards.

Select the checkboxes beside editable items, then use **Move / tag** to change folders or add/remove tags in bulk. Choose existing tags from the dropdown, or type new tags separated by commas. You can select several tags; tags already entered are excluded from the dropdown. Choices come from items you can see in that library. Up to 200 items can be changed at once. Tags are lowercased and deduplicated, with at most 30 tags of 40 characters per item. The tag filter combines with folder, search, group, status, and sort controls. Folder/tag changes do not change content access or what is published on screens. View-only items can be browsed and filtered but cannot be moved or tagged.

Folders must be empty before deletion. Only admins can change folders; organizing content in a folder does not share the slides or playlists inside it. Folder names and nesting are visible to every signed-in user. Folder visibility does not grant access to its contents; existing slide, playlist, and media permissions still apply. Legacy folder ownership or Edit grants do not allow non-admins to change the folder.

## Linked playlist forks

Use the fork icon beside a published playlist to create a **linked fork**. Choose a name and managing group (or personal ownership). Its folder and tags start independently of the master. The fork initially includes all entries from the published master. Use **Skip** to omit an entry from this fork and turn it off to restore that entry. Skipped entries stay in the editor, and Save draft/Publish playlist control when the change reaches screens. Add local slides, set per-entry timing overrides, change **Playback speed**, or reorder entries without changing the master or any other fork.

**Follow master order** follows upstream reordering and keeps local slides after the inherited entry they follow. **Custom order** retains your order and appends newly published master entries. Moving an entry selects Custom order automatically. Removing a source entry removes it from forks; a local slide anchored to it moves to the end. Repeated copies of the same slide have separate timing and Skip overrides. Use **Reset duration to master** to remove an override. Inherited slides and schedules remain controlled by the master; local entries can be removed and scheduled normally.

Save and publish the fork once to use it on a screen. Subsequent master publications automatically update the fork using its last published overrides. Unpublished local draft changes stay unpublished. Master draft changes do not affect forks until the master is published; slide content edits retain the existing automatic refresh behavior. At 1× speed timing is unchanged; 2× halves durations, rounded and limited to 2–3600 seconds.

Every fork recipient must be able to view its master and all included slides. If access is missing or the combined playlist exceeds 200 entries, automatic publication pauses, a warning appears, and screens retain the last valid publication. Correct access or shorten the fork, then publish the fork or master to retry. A master cannot be deleted while it has forks. Forks can be nested up to eight levels. These features are resolved by the server; existing Pi and Android players do not need an update for them.

## Slide properties

The add controls in the Layers panel have two groups: **Content** for text, images, rectangles, and circles; and **Widgets** for clocks, weather, counters, and stock trackers. Hover over an icon to see its name.

Select a layer to edit it in the right sidebar. On phones, use **Canvas**, **Layers**, and **Properties** below the preview. Properties scroll independently while the canvas stays visible; Canvas expands the preview. The slide name and save status have their own header row. Controls are grouped into Content, Source image, or Widget settings; Layout; Appearance or Image display; and Arrange. Related numeric fields sit side by side. Expand **Crop adjustments** under Image display to reveal image zoom, focal position, and crop reset controls.

The **Layer lock** selector stays at the top. **Lock everything** disables movement and editing; choose Unlocked to edit again. **Lock position** keeps X and Y fixed while allowing text, image, and widget settings to change. Use **Replace image** to choose a different image while keeping the layer's frame and position; replacement resets its crop.

Changing dimensions while movement is locked limits the layer to the space available at its fixed position. **Add image** always creates a new layer, including when an existing image is selected or fully locked.

## Upload media

Drop files anywhere on the Media page to upload them. Each item shows its name without the file extension, its type, size, and dimensions, and how many slides use it. Deleting media that slides still use asks you to confirm first.

## Start from a template

On Slides, open **Templates** next to **New slide** to start from Announcement, Menu, Opening hours, or Portrait poster layouts.

## Screens by site and schedules

On Screens, select **Group by site** to list screens under each site with a count of offline screens; the choice is remembered. On phones, History and Screen setup sit under **More**, and the Site filter is inside **Filters**.

When a playlist has scheduled slides, its editor shows a **Schedule calendar** with the next 14 days (US Central time) and a bar for when each scheduled slide plays.

## Organize media

Media supports nested named folders, image tags, filename/tag search, tag filtering, and **Small grid**, **Medium grid**, **Large grid**, and **List view**. The selected layout is preserved in the URL through reload and browser Back; grids use one column on phones. Choose a folder location when creating or renaming a folder; folder paths appear in the browser and folder selectors. On desktop, expand or collapse folder branches with the arrows; long names stay on one line and their full paths appear on hover or focus. On phones, tap the current folder to open the tree and view its full path. Choose **Tags** to expand the tag filter. Cards show one image tag and a **+N** control for the full tag list in Image details. Folders must have no images or subfolders before deletion. Sort by name, upload date, or file size in either direction. The editor's image picker includes the same folder and search controls. Upload GIFs for animated playback; OpenFrame converts them to animated WebP while keeping the frame timing and loop.

When uploading from a slide's image picker, select **Share uploaded images with this slide’s audience** to give the new images the same user and group access as that slide. This is useful when adding media to a shared slide; otherwise the media owner can share it later in Media.

Images attached to shared slides, playlists, or screens appear as **Read-only** when you lack direct media access. This includes images retained in a published snapshot after the draft changes. You can view or choose them in the image picker; changing their names, tags, folders, sharing, or deleting them requires direct media access.

Select individual images or all visible results to move, add/remove tags, or delete them together. Click an image to rename it or edit its folder and full tag list. Both tag forms let you select existing tags from visible media or type new comma-separated tags. Select a folder, then choose **Edit folder** to change its name or choose a different **Folder location**. Tags are normalized to lowercase and deduplicated, with a limit of 30 per image. Uploading multiple files puts them in the current folder.

Deleting an image removes its file. Any saved slide or published playlist that used it keeps the same layer size and position and displays a **Removed media** placeholder. The placeholder updates on players with the next publication sync; update Pi and Android players to 0.10.8 first. Existing untagged media remains available under Unfiled; its original URL is unchanged.

## Groups and access

Groups appear as compact, indented rows with member and subgroup counts. Click a group to expand its membership and location controls. Groups can be nested and existing groups can be moved using **Group location**. A parent membership grants access to content in every subgroup. Slides and playlists are also viewable from descendant groups; inherited access is View only, and siblings remain separate. Screen and media grants retain downward-only inheritance. **Manage access** indents nested groups. Global admins can add existing users directly to groups and click a user under **Users & Groups > Users** to edit their account role, memberships, and direct content access.

To use cropping, counters, and prepared-frame playback on an existing Pi installation, update `player/agent.py` and the complete `player/web/` directory, then restart the agent and kiosk. Include all JavaScript modules, not just `player.js`. Updating the Docker server alone does not update installed player code. Existing slide backgrounds, colors, and saved formatting are preserved. Older images default to a centered crop at 1x zoom, with no data migration.

## Prepared playback

Each playlist entry has a **Schedule** toggle. Date/time fields are hidden when it is off, and the entry plays without date limits. Turning it back on restores retained dates. Entries saved before this toggle was added are enabled automatically when they already contain a start or expiration date. Save and publish toggle changes to apply them to players.

In Edit playlist, each entry has optional **Starts at** and **Expires at** date/time fields. Empty fields mean no lower or upper limit. The editor names the browser's local timezone and shows the duration playing now separately from the duration across all entries. Times are entered in that timezone and saved as absolute UTC instants; expiration must be later than start. Save and publish to apply changes to devices. The same slide can have different windows in different playlist entries.

Players evaluate these windows locally, including offline. Start is inclusive; expiration is exclusive and can interrupt a slide before its duration ends. If no entries are eligible, the screen stays empty until one becomes eligible. All publication assets, including future entries, are downloaded ahead of time; frames still require preparation before display. Keep Pi clocks synchronized and update the complete `player/web` directory before publishing schedules: older players ignore these fields. Recurring weekday/time-of-day schedules are not included.

The agent downloads and checksum-verifies every image in a publication before committing its manifest to disk. The browser then maintains one visible slide and one next-slide frame. It constructs the next frame offscreen, decodes its actual image elements, waits for widget readiness and fonts, and completes text layout before making it eligible to display. At the deadline it activates the prepared widgets and displays the complete frame, never individual layers in succession.

**Transition** applies to the whole playlist: Cut (default), Fade, Slide left, or Slide right. Animation duration ranges from 0.2 to 2.0 seconds, defaulting to 0.5 seconds. Save and publish to apply changes to screens. Photos, text, and widgets animate together. During an animation only the incoming and outgoing frames are retained; the outgoing frame is disposed before preparing another. Each slide's display duration starts after its incoming animation finishes, so animated transitions add to the loop length. The displayed playlist total includes transitions for all entries; schedules can shorten the actual rotation.

Initial display, new publications, rotation changes, and viewport changes use a cut once the replacement is ready. Reduced-motion preferences and browsers without animation support also use cuts. Expiration, blanking, and revocation cancel an in-progress transition. One-slide rotations do not animate repeatedly. Existing players need the updated complete `player/web` directory and a kiosk restart; older players ignore transition settings and keep using cuts. No manifest migration is required, and a server update alone does not update player code.

If the next frame is late, the current complete slide remains visible. If preparation fails or exceeds its 15-second readiness timeout, the player reports the error and retries after two seconds. The next slide receives its full scheduled duration once displayed. New publications, rotation changes, and refreshes also keep the current frame up until their replacement is ready. Blanking and revocation deliberately clear the display immediately. A one-slide playlist stays mounted rather than repeatedly rebuilding.

Only visible widgets run update timers. Counters wake at their selected unit boundary. Clock format supports HH:MM or HH:MM:SS plus a 24-hour time toggle; defaults are HH:MM in 12-hour time with AM/PM. Clocks wake once per minute or once per second according to that setting. Editor and player use their machine's local timezone. Existing Pis need the updated complete `player/web` directory, including `clock.js`. Cancelled frames release image elements, widget resources, and timers. Local images use immutable browser caching and are streamed by the agent without copying the entire response into memory.

Screens shows the browser's playback phase, last preparation time, delayed-switch count, and readiness error. A delayed-switch count means the player held a slide past its deadline; it is cumulative for the browser session. The browser reports to the local agent every five seconds, and the agent includes this in its normal server heartbeat. No browser report for 30 seconds is reported as stalled.

This removes the clear-then-load transition path, but is not a guarantee of zero dropped frames on every device. Two complex slides can still exceed a small device's memory or rendering capacity, and browser decoding/layout tests do not measure HDMI output or GPU composition. Start with a representative photo/widget loop and measure on your target Pi. See [docs/playback-testing.md](playback-testing.md) for the hardware acceptance checklist.

Media folders appear as an indented tree shared with all signed-in users. Only admins can create, rename, delete, or move folders. Admins can drag a folder onto another folder to move it inside, or onto **All media** to move it back to the top level. Its subfolders and images remain inside it. On touch devices or with a keyboard, select **Edit folder** and choose **Folder location** instead. Moves preserve existing access grants; moving a folder does not automatically share its contents with the destination audience.

On **Media**, select **Upload** and choose one or multiple files. A panel in the bottom right shows overall transfer progress, each file's queued/uploading/processing state, and confirmed results. Images are marked **Uploaded** only after the server saves them. Files upload one at a time; a failed file does not stop the remaining files. The panel stays visible when switching pages, lets you cancel pending transfers and queued files (an image already processing finishes and is confirmed), and remains until dismissed after completion. The destination folder is the one selected when you start the batch. Only one batch runs at a time. Existing image size/format limits still apply.

## Shapes and narrow weather panels

Add **Rectangle** or **Circle** in the slide editor. Rectangles also make squares; start with a square and resize its width and height independently. Set **Fill color**, **Outline color**, and **Outline width**; turn off **Fill shape** for an outline-only shape. Rectangles have an adjustable **Corner radius**, clamped visually to fit the smaller side. Outlines stay within the layer's bounds. Shapes support the same move, resize, layer-order, undo, and lock controls as other layers.

Choose **Weather layout > Vertical** for a narrow panel. **Fit right sidebar** places it in the rightmost 16% of the canvas at 80% height with auto-size enabled. Change height, width, and vertical alignment to make a shorter panel or fill a larger area. Current weather stacks its icon and temperature; the six-hour display stacks forecast rows. Both editor and player use the same layout and auto-size calculation.

## Stock tracker

As an admin, open **Settings > Stock quotes**, obtain one [Finnhub API key](https://finnhub.io/register), and select **Connect stock quotes**. The key is encrypted in the server's data directory and never returned to the browser or sent to players. Data availability and any market-data delay depend on your Finnhub account; no live provider account was used in development verification.

Add **Stock tracker** in the editor and enter up to eight US symbols separated by commas, such as `WMT, AAPL`. OpenFrame shares one quote cache across screens and refreshes each watched symbol at most once every 15 minutes during scheduled US regular hours (09:30–16:00 America/New_York, weekdays, with daylight-saving handling). It may fetch an initial quote outside those hours. The schedule does not include an exchange holiday calendar; holiday calls may return the last trading quote. Prices show their actual quote timestamp, cached status, USD value, and change from the prior close. Provider failures retain the last usable quote. Quotes refresh with player sync rather than waiting for a new playlist publication; offline players retain their last saved snapshot.

The server bounds the shared cache to 64 symbols, two concurrent provider requests, and 30 quote requests per minute. Eight active symbols normally require at most 208 scheduled quote requests over a full regular trading day, plus initial quotes. Check the provider's current plan allowance before connecting; a provider limit or outage can delay updates.

**Player upgrade:** shapes, stock trackers, and vertical weather require player **0.10.11 or newer**, which accepts playlist schema 3. Upgrade affected players before publishing these layers. Playlists without these features remain schema 2. Updated players also accept schemas 1 and 2 from older servers. Server and player patches are local until published.

Writable media can be dragged by its thumbnail onto a folder. Select several images first to move them together; drop onto **Unfiled** to remove their folder assignment. Shared read-only media cannot be moved. The **Move** button remains available for touch and keyboard use.

On **Slides**, use the icon-only view controls to choose **List view**, **Small grid**, **Medium grid**, or **Large grid**. Hover or focus a control for its label. Use **Sort by** to order slides by **Name A–Z**, **Newest first**, or **Oldest first** (by last change); Playlists offers the same choices. The selected view and sort order are remembered in this browser and keep the same search, group, and status filters.

Slides, Playlists, and Media share one layout for each item. The **⋯ More actions** menu on every card or row lists the same actions in the same order: Edit, Preview, Duplicate, Fork, Tags, Make public, Manage access, History, and Delete (only the actions you have permission for appear). Under the name, a quiet line shows where the item is used ("In 2 playlists · on 4 screens"), its tags, a **Public** chip, and a shared-with count; hover the count to see who has access, or click it to manage access. Tick **Select visible** above the list, or individual checkboxes, to work on several items at once: the same bar offers **Move / tag**, **Assign access** (slides), and **Delete selected**. Filters are hidden until a library has something to filter.

## Data feeds and live dashboards

To start over with metric integrations, administrators can use **Settings → Data feeds → Reset all data connections**, or delete an application/feed individually. Widgets stay in place in drafts and published playlists, show waiting data after sync, and can be connected to replacement sources later. See [resetting data connections](data-connection-reset.md).

As an admin, open **Settings → Data feeds → New application** to give an integration one application API key. Choose its managing group once; the application supplies a stable feed name and JSON metric names/values, and OpenFrame creates feeds and fields on first push. New metrics appear automatically, omitted metrics keep their values, and existing types stay fixed. Application keys can be rotated or revoked under **Manage keys**. Select the created feed/field in a slide widget as usual. See [automatic metric ingestion](data-feeds-api.md#application-keys-automatic-metric-creation) for an example.

As an admin, open **Settings → Data feeds** to create a reusable data source. Choose its managing group, then define named fields as Number, Time series, or Categories. Field keys/types are fixed after creation. Click a feed to see its latest snapshot, generate a named API key for an application, copy an example request/payload, or revoke a key. The generated key appears once in a pop-up with the update URL. API keys are write-only, scoped to that feed, and can expire after your selected period or be set to **Never expires**. Send the key in the `Authorization: Bearer YOUR_API_KEY` header; the application does not need to sign in. Only admins can create, change, or delete feeds and manage their API keys. Users with viewing access can use shared feeds in slide widgets; inherited group access remains View only.

Give your integrator the [standalone API guide](data-feeds-api.md), [OpenAPI JSON](../server/data-feeds.openapi.json), your feed ID/field definitions, and an API key through a secret store. Both documents are also linked directly from Settings → Data feeds. **Copy integration details** gives you the feed ID, field definitions, update URL, and documentation links in one copyable JSON handoff; API keys are supplied separately. The Python example needs no third-party packages. Send complete snapshots; the API does not append historical measurements for you.

In the slide editor's **Widgets** group, insert a Metric, Progress bar, Line graph, or Bar chart. Choose the feed and matching field. Progress can use a fixed target or a second number field, and can run vertically. Set title, units, decimals, and colors; resize the widget to fit. Charts use bounded data and automatic axes. Viewers need access to the feed as well as the slide. Manage Access shows the same View/Edit sharing controls as slides.

Choose **Card style → Split header** for blue header tiles, superscript values, radial gauges, sparklines, or white-pill mini tables and channel breakdowns. Optional delta fields, goals, and footer labels use the same feed. Existing widgets stay Classic. The card appearance requires player **0.11.1+**; see [widget card setup](widget-cards.md) for examples and upgrade details.

Use **Widgets → Table** for SMCC-style numeric tables. Choose the table feed and Categories field, then set **First row** and **Visible rows** to show up to 100 rows or divide one field across cards. Ranges and views beyond row 40 require server **0.29.7** and player **0.15.4**. The new table controls need server **0.26.1** and player **0.12.1**. [SMCC table ingestion](data-feeds-api.md#smcc-and-other-numeric-tables) uses the existing application key and row format.

For split-header cards, **Text size and alignment** controls value alignment and separate header/value/detail text sizes. **Card padding** holds horizontal/vertical body padding. **Ctrl+click** items on the slide or in Layers (**Command+click** on Mac) to select multiple items, then use Properties to align their edges or centers and space them evenly. You can also enter **Arrange layers** from Layers. Select one row or column at a time; alignment needs two layers and spacing needs three. Locked layers must be unlocked first. Each action supports Undo. The new card presentation settings need server **0.26.2** and player **0.12.2**; see [widget cards](widget-cards.md) for details.

Use **Goals and status colors** for optional red/yellow/green thresholds. Choose Higher or Lower is better, then set the green goal and yellow warning level in feed units. Circle cards can reuse their existing Target or live Target field; custom goals also support zero. Circle rings show status while headers retain their configured color and values stay navy; tables color each row separately. Circle centers no longer show Score. These changes require server **0.27.1** and player **0.13.1**; see [threshold details](widget-cards.md#values-and-comparisons).

Publish the playlist layout once. Further data updates appear through normal player sync (usually about 15 seconds), without republishing or restarting the slide. An optional age label marks stale data after your chosen threshold. Offline Pi/Android players retain the latest cached snapshot, including after restart. They clear revoked data after a successful online sync. Upgrade players to **0.10.13 or later** before assigning slides with data widgets; ordinary older slides remain compatible.

## Generated starter text

New slides mark their generated “Something worth\nsharing.” text as a starter. Publishing removes that layer if its text was never edited, including when an image covers it. Saving and draft previews keep the starter until publication. Changing its text clears the marker; changing it back later does not make it eligible for cleanup. Text added deliberately, and existing unmarked slides, are preserved. Cleanup updates editable source slides and their existing publications. For a shared slide you can only view, cleanup affects your published snapshot without changing the owner's slide. Failed publications leave source slides untouched.

Deleting a slide is blocked while it remains in a playlist draft or publication. The confirmation lists visible dependent playlists; remove the slide, save the drafts, and publish their replacements first. Restart/revoke confirmations explain screen interruption and reconnect behavior. Revoking a feed API key requires confirmation and immediately stops that application's updates.

Administrators can change **Settings → Data feeds → Feed limits → Fields per
feed** (server 0.32.0+). The default is 100, with a range of 1–500.
Changes take effect immediately and persist after restart. Lowering the limit
preserves existing fields and value updates; new feeds/additional fields must
fit the current setting. Existing numbered sources are not automatically merged.

## Slide editing ribbon

New slides stay in your browser as unsaved drafts. Opening **New slide** and
closing it without edits does not create a library item. Save becomes available
once you change the draft; closing an edited draft offers the usual unsaved-change
choice. A blank slide can be saved intentionally after editing its name or canvas.

Everything you can insert is in the ribbon: **Text box**, **Image / video**, **Shape**
(rectangle or circle) and **Widgets** (clock, weather, forecast card, counter, stocks and
the data widgets). **Background** sits next to **Slide orientation**, and Delete is the
trash icon in Properties. **Slide orientation** switches between
1920 × 1080 landscape and 1080 × 1920 portrait. Existing layer positions retain
their proportions; review text wrapping and image cropping after switching.

Select a text box for font family, size, bold, italic, underline, alignment,
line spacing and color. **Auto fit** fits text to its box; entering a font size
switches back to a fixed size. Custom uploaded fonts are also available in the
ribbon. Press **Delete** to remove the selected layer, or the selected unlocked
layers in Arrange mode. Full locks are respected. Delete inside text fields edits
text as usual, and Undo restores removed layers.

In text properties, choose **Live metric in text → Metric source**, then put the
field token anywhere in the sentence, for example:

```text
We are <AccidentFreeDays> days accident free.
```

Each text box binds one numeric field; its token may appear more than once.
Values update without publishing the slide again. Decimal places are configurable;
zero remains zero, and unavailable or missing values display an em dash. Store
application sources follow each screen's assigned store, using the same feed
permissions and transfer isolation as metric cards. Share the feed separately.
Update Pi/Android players to **0.15.10 or newer** before using metric sentences or
italic/underline/line spacing; older players retain their older text rendering.

New metric widgets use header cards. Existing simple widgets keep their saved
appearance. **Update to header card** is an explicit conversion; review the
canvas and save, or use Undo to retain the original. Number presets include whole
numbers, dollars with two decimals, and percentages with one decimal. Percentages
format values already on a 0–100 scale; they do not multiply fractions by 100.

See [Audit and history](audit-history.md) for administrator change review and restoration.

To share several slides, select their checkboxes in Slides and choose **Assign
access** in the selection toolbar. Choose a group (or, for administrators, a user),
choose **View** or **Edit**, then **Apply**. The chosen permission applies to that
recipient on every selected slide, including replacing their previous direct
permission. Other recipients and ownership stay unchanged. You must have sharing
permission on every selected slide. Up to 100 slides can be updated at once;
validation or linked-content sharing failures leave the entire batch unchanged.

## Consistent library filters

Slides, Playlists, Screens and Media use the same filter bar: **Search**, an
always-visible **Site** selector, secondary **Group** and **Status** filters
(**Type** for Media), and **Tags** where supported. On phones, **Filters** expands
the secondary controls; Site remains visible. Result counts, Clear filters, and
sort/view tools use the same layout. Clear filters also resets the folder scope.

Site selections are saved separately for each page and signed-in account during
the browser session. They clear on logout or if the selected site is no longer
available. **All sites** shows everything you already have access to.

For Slides, Playlists and Media, a site includes content shared with its access
group (including related parent/child groups), playlists assigned to its screens,
and the slides/media used by those playlists. **Unassigned** shows content with
no known site association. A shared item may appear under several sites. Screens
retain their assigned/requested-site filtering. Filtering does not grant access,
move content, change ownership or alter what a screen plays.
