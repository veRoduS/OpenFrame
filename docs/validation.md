# Validation record

## Approved milestone preparation — server 0.37.0 / player 0.15.10

The owner approved this milestone and its latest release on December 4, 2026. It publishes local revision 0.36.1 (home store for multi-store users, public slides in every store view, Tags/Access hidden on view-only items, admin stale content report). Lint, TypeScript, the production build, 299 Node tests and 101 Python tests pass, as do the browser suites run by CI, in Chromium on Linux. The home store selector, a public slide in a store view, and the Stale content page were checked in screenshots. The home-focus, sites, ui-layout, weather, widgets, workspace-ui and player-connectivity browser suites fail identically on 0.35.0 and are not run by CI; they were left as found. The compatibility review at server 0.37.0 covers the server-only changes. Image publication and the GitHub Release are results of the tag workflow. Physical Pi and TV acceptance, browsers other than Chromium, and deployment to a running server are not established.

## Approved milestone preparation — server 0.36.0 / player 0.15.10

The owner approved this milestone and its latest release on December 3, 2026. It publishes local revisions 0.35.1 to 0.35.6 (playlist and screen history, Central-time history, text box resizing and Text toolbar, imported pictures tied to their slide, merged home workspace picker). Lint, TypeScript, the production build, 297 Node tests and the browser suites run by CI pass in Chromium on Linux. The home-focus, sites, ui-layout, weather, widgets, workspace-ui and player-connectivity browser suites fail identically on 0.35.0 and are not run by CI; they were left as found. The compatibility review at server 0.36.0 covers the server-only changes. Image publication and the GitHub Release are results of the tag workflow. Physical Pi and TV acceptance, browsers other than Chromium, and deployment to a running server are not established.

## Approved milestone preparation — server 0.35.0 / player 0.15.10

The owner approved this milestone and its latest release on December 3, 2026. It publishes local revisions 0.34.1 to 0.34.4 (multi-store users, slide history, PowerPoint import, public slides). The PowerPoint importer was tested only against generated sample decks, and the new screens were not exercised in a browser. The compatibility review at server 0.34.4 covers the additive browser-API changes. Image publication and the GitHub Release are results of the tag workflow. Physical Pi and TV acceptance, browsers other than Chromium, and deployment to a running server are not established.

## Approved milestone preparation — server 0.34.0 / player 0.15.10

The owner approved this milestone and its release on November 23, 2026. It publishes local revision 0.33.1, which merged through pull request #6 with all CI jobs passing, including native AMD64/ARM64 Docker checks and the Chromium regressions on Ubuntu 24.04. The milestone changes only versions, release notes and the image workflow's release allowlist; its checks are repeated below. The compatibility review at server 0.33.0 remains current because no contract changed. Image publication and the GitHub Release are results of the tag workflow. Physical Pi and TV acceptance, browsers other than Chromium, and deployment to a running server are not established.

## Local public landing page redesign — server 0.33.1

Checked on November 12, 2026: 293 Node tests pass without skips, including real Python-agent integration and FFmpeg conversion; all 101 Python tests pass. Lint, TypeScript, the production build, version consistency, repository/documentation checks, the compatibility check, and Pi shell syntax pass. The landing Chromium suite verifies that the page requests nothing from the API or another origin; login/logout, persisted sessions, and legacy invitations; the copy button and FAQ; the sample playlist under reduced motion (paused, steppable, every screen on the same slide, player clock format) and without it (advancing, pausable); the loopback-address example; mobile navigation; loaded images; and unclipped sections with a whole, in-view wall display at 1920, 1440, 1280, 768, 390, and 320 pixels. The Android download, accounts, editor ribbon, and library filter Chromium suites also pass. Full-page screenshots at those widths and at 1100 pixels, the slide transition, keyboard focus order, and the open menu, FAQ, and copied states were visually inspected, and text colours were measured at 4.5:1 contrast or better.

The change is confined to the public page, its browser test and documentation, the three workspace captures, and two font development dependencies whose Latin subsets are bundled under the SIL Open Font License 1.1. The page imports the player's clock formatter without modifying it; the server API and the manifest, sync, and update contracts are unchanged, and no player code or timers changed.

`tests/workspace-ui.browser.mjs` stops at its starter-caption assertion on the unmodified 0.33.0 source as well and was left as found. `pnpm audit` reports one moderate advisory in `qs` through Express, below the CI threshold and not introduced here. These checks used Chromium on Linux only. Safari, Firefox, and physical phones were not tested, and nothing here establishes Pi or TV behaviour, a container build, a source push, or a deployment.

## Local goal colors and circle captions — server 0.27.1 / player 0.13.1

Checked on October 20, 2026: 240 Node tests pass without skips, including real Python-agent integration; all 97 Python tests and 33 Android JVM tests pass. Threshold tests cover inclusive cutoffs, raw-value comparisons, lower/zero/negative/fractional goals, fixed/live/custom gauge goals, invalid ordering, unavailable data, and disabled settings. The new Chromium suite verifies controls, saved/reopened configuration, 320px layout, published live red/yellow/green transitions without frame replacement, per-row table colors, missing/invalid goals, and removal of Score from circle centers. The split-card and card-layout Chromium regressions also pass. Threshold and mobile screenshots were visually inspected. Lint, TypeScript, production build, version/repository checks, and compatibility review pass.

Colors start off for existing cards. Update players to 0.13.1 to display goal colors and caption-free circles; older players ignore the four optional threshold fields and keep Score. Ingestion, snapshot, manifest, sync, and updater protocols are unchanged, and no dependencies or timers are added. These checks do not establish physical Onn/Pi acceptance, a signed APK, source push, or deployment.

## Approved milestone preparation — server 0.27.0 / player 0.13.0

The owner authorized the source push and signed APK build on October 20, 2026. This milestone preserves both local patch commits for tables and card layout controls. Their checks passed 235 Node tests with no skips, 97 Python tests, 33 Android JVM tests, and five relevant Chromium suites. The release changes component versions and release notes; hosted CI, native container checks, image publication, and signed APK publication are separate workflow results. Updating a running server or installing on a physical TV is not performed by the source push.

## Local card layout controls — server 0.26.2 / player 0.12.2

Checked on October 20, 2026: 235 Node tests pass with no skips, including real Python-agent integration; all 97 Python tests and 33 Android native JVM tests pass. The card-layout Chromium suite verifies saved/reopened typography, value alignment and body padding, published rendering, canvas/checkbox selection, locked selections, equal-gap distribution, alignment, undo/redo, 320px controls, and finite rendering at 50%/200% text sizes and 0/48px padding. Line supporting text stays clear of the plot. Screenshots of the extreme settings and mobile arrangement controls were visually inspected. Existing split-card, table, classic data-feed, and editor-lock browser regressions pass, as do lint, TypeScript, production build, version/repository checks, and compatibility review.

Older players ignore the six new presentation fields; install player 0.12.2 to see them. Arrangement changes ordinary layer coordinates. Defaults retain the existing layouts, and ingestion/manifest/sync/update contracts are unchanged. No dependencies or player timers were added. These are local checks; no source push, signed APK, deployment, or physical Onn/Pi validation is established here.

## Local SMCC numeric tables — server 0.26.1 / player 0.12.1

Checked on October 20, 2026: 232 Node tests pass with no skips, including real Python-agent integration and application-key table ingestion; all 97 Python tests and 33 Android native JVM tests pass. The table Chromium suite sends SMCC-style categories arrays through a real disposable server, verifies separate metric/table feeds and stable types, saves/reopens the Table preset and row ranges, checks 320px controls and bounded 40-row rendering, and verifies live updates and shrinking snapshots without replacing the active frame. Table screenshots were visually inspected. Existing card and classic feed browser checks, lint, TypeScript, production build, repository checks, and version checks pass.

Ingestion remains the existing numeric categories format: one label/value pair per row, at most 40 rows. The new Table option is an editor preset over that format. Row offsets and displays larger than eight rows require player 0.12.1; older players ignore offsets and keep their previous row limit. No real SMCC credentials, live SMCC installation, production data, signed APK, source push, or physical-device validation is involved in these local checks.

## Approved milestone preparation — server 0.26.0 / player 0.12.0

Checked on October 20, 2026: all 231 Node tests pass with real Python-agent integration and no skips; all 97 Python tests and 33 Android native JVM tests pass. Split-card, classic data-feed, and player-startup Chromium suites pass. A clean frozen-lockfile dependency installation, full and production advisory audits (zero known vulnerabilities), lint, TypeScript, production build, Pi shell syntax, workflow YAML parsing, version consistency, repository checks, and compatibility review pass.

An adapted local AMD64 container build uses a temporary CA mount for managed-environment networking. Isolated runtime checks pass for health/version, UI, initial login, real FFmpeg optimization, poster/media integrity, container replacement, and stopped-volume backup/restore. Hosted native ARM64 checks and signed APK publication are separate workflow results. Physical Onn/Pi display performance and installation acceptance remain unverified. No running server or TV is updated by these local checks.

## Local line statistics — server 0.25.5 / player 0.11.5

Checked on October 20, 2026: all 231 Node tests pass without skips, including real Python-agent integration, and all 97 Python tests pass. The split-card Chromium suite verifies the new default-off statistics option, saved/reopened settings, correct rounded min/avg/max values, and live negative-series changes without frame replacement. It also covers existing card fitting, safe SVG, compact controls, and lifecycle behavior. The centered-gauge/reference gallery was visually inspected. Lint, TypeScript, production build, version consistency, repository checks, and compatibility checks pass. No physical-device performance, signed APK, or hosted workflow execution is established by these local checks.

## Local split header cards — server 0.25.1 / player 0.11.1

Checked on October 19, 2026: 231 Node tests pass with real Python-agent integration and no skips; all 97 Python tests and 33 Android native JVM tests pass. TypeScript, lint, the production web build, version consistency, repository/documentation checks, and diff hygiene pass. No dependencies were added.

The split card Chromium suite exercises the real editor's style choices, saved/reopened settings, comparison binding resets on feed changes, 320px controls, an eight-card published player gallery, live updates without replacing the active frame, safe SVG text, isolated clip/gradient IDs, zero gauges, negative/large values, dense rows, freshness/unavailable states, classic fallback, and widget disposal. Reference, edge-case, and mobile screenshots were visually inspected. Existing data-feed and player-startup browser regressions also pass. Tests use disposable local data and fictional metrics.

Card settings preserve manifest schemas and feed payloads. Players before 0.11.1 retain the existing classic data rendering; the new appearance requires the updated shared renderer. Pi's local allowlist serves the added module, and Android's existing asset packaging includes it. No signed APK, source push, deployment, or physical Onn/Pi performance validation is part of this local revision.

## GitHub milestone server 0.25.0 / player 0.11.0

Checked on October 18, 2026: the approved source milestone preserves both local revisions below. The annotated `v0.25.0` tag points to `aefa9264da9a6c89528e11b36e6e01f5eb311942`. Local milestone version/compatibility/repository checks, lint, TypeScript, production build, and 25 release-tool tests pass.

The first hosted run exposed a workflow context error before tests started: browser tool paths used `runner.temp` in job-level environment settings. Moving path initialization into a step fixed it. [Main-branch CI](https://github.com/veRoduS/OpenFrame/actions/runs/39136730828) and [the corrected publication workflow](https://github.com/veRoduS/OpenFrame/actions/runs/39136730872) passed code/dependency checks, Node/Python tests, all seven selected Chromium suites, native Android JVM tests, and native AMD64/ARM64 Docker startup, image codec, login, replacement, and managed WireGuard helper checks. Publication checks use the immutable tagged source with the corrected workflow definition from main.

[Android publication](https://github.com/veRoduS/OpenFrame/actions/runs/39136603330) passed `testDebugUnitTest`, `lintRelease`, `assembleRelease`, and APK package/alignment/signature verification using the existing key. The published player 0.11.0 archive and latest metadata identify source commit `aefa9264da9a6c89528e11b36e6e01f5eb311942`; the APK SHA-256 is `442b1ac8bfedb1f4a37d2d5ab41bea230f7e79541a214db0d108184052c8f839`.

These hosted checks close the CI, native ARM64 container, and signed APK build gaps recorded during local work. Physical Onn/Pi installation, decoding, offline power cycles, and 24-hour playback acceptance remain outstanding. Upgrade players before assigning schema 5 video; see the [release notes](release-notes/0.25.0.md).

## Local server 0.24.2 / player 0.10.16: project health cleanup

Checked on October 17, 2026 (America/Chicago): all 228 Node tests, 97 Python tests, and 33 native Java tests pass. Node coverage includes real Python-agent integration and FFmpeg conversion, bounded multipart fields, atomic image-save rollback with injected database/grant failures, and consistent font deletion. Player tests cover the Pi's 4 MiB response cap, preserved offline state, shared font references, and cancelled/late font loads. Native Java compiles against the official API 35 platform; no native implementation changed in this revision.

Ten Chromium suites pass: media uploads, editor locks, player video, player startup, transitions, player fonts, editor font settings, library selection, workspace UI, and responsive UI layout. These cover real font reuse/disposal and deferred stale editor loads as well as the retained Base UI state styles after removing the shadcn CLI dependency. A clean frozen install, lint, TypeScript, production build, formatting of changed implementation files, shell syntax, version/repository checks, and compatible engineering review pass.

The initial full dependency audit reported five development-tool advisories (three high, two critical); production packages had none. Removing the unused generator dependency tree and updating oxfmt/source-map-js reduces the audited package total from 529 to 301. Repeated full and production-only audits report zero known vulnerabilities. CI now explicitly provisions FFmpeg, runs selected browser and native Android regressions without signing, and gates high/critical dependency advisories. The obsolete one-time 0.16.0 release-retry workflow is removed.

A local native amd64 Docker build passes using an ignored Dockerfile adapted for the session's CA secret mounts and checkout read permissions. Disposable containers with external networking disabled verify server 0.24.2 health/UI, generated administrator login, real H.264 video optimization/audio removal, poster/checksum integrity, persistence after container replacement, and stopped-volume backup/restore. Temporary containers, volumes, and the backup archive were removed. The production Dockerfile and Compose configuration are unchanged.

This is local source work; no deployment, source push, GitHub workflow execution, or signed APK publication occurred. Physical Onn/Pi and long-duration acceptance, the existing-key APK build/install, and native ARM64 container validation remain outstanding. See the completed [maintenance punchlist](maintenance-punchlist.md) for findings, retained compatibility files, and follow-up work.

## Local server 0.24.1 / player 0.10.15: cached video framework

Checked on 2026-10-17: all 221 Node tests, 96 Python tests, and 33 native Java tests pass. Node coverage includes real FFmpeg encoding, real Python-agent integration, job ownership and cancellation, queue bounds, permissions changing during conversion, video/poster publication and deletion, and authorized byte ranges. Synthetic landscape/portrait inputs verify H.264, stripped audio, frame-rate/resolution limits, poster generation, and duration rejection. Native tests cover offline verified caches and local bounded range streams; all Android production Java compiles against the official API 35 platform with the Java 8 target.

Five Chromium browser suites pass: media uploads, editor locks, player video, player startup, and transitions. They cover video-job progress, poster-only library/editor views, one-video insertion/replacement, real MP4 autoplay/loops, prepared posters without another media source, release-before-open transitions, blank/background cleanup, corrupt-video fallback/error reporting, stale lifecycle command rejection, and existing image playback. Lint, TypeScript, production web build, version consistency, repository checks, and diff hygiene pass. The installed Vite/compiler binaries were used directly because the environment's pnpm wrapper could not initialize its home directory.

Schema 5 video publications require player 0.10.15+; upgrade players first. Existing image/widget publications preserve schemas 2/3/4, and the updated players continue accepting schemas 1–4. The explicit compatibility review records the conditional upgrade requirement. The cache protects current and incoming publications within 256 MiB; each optimized video is capped at 25 MiB.

This is local source work. No deployment, source push, signed APK build/publication, or Docker rebuild was performed. FFmpeg is added to the runtime Dockerfile, but the changed image still needs container acceptance. Physical Onn/Pi decoding, offline power cycles, dropped frames, thermals, and a 24-hour run remain outstanding; follow [video acceptance](video-support.md#acceptance).

## GitHub milestone 0.22.0: shared folders, upload progress, and library fixes

Checked on 2026-10-06: all 189 Node tests and 92 Python tests pass, including real Python-agent integration. The five browser suites for library access, media uploads, tag selection, playlist picking, and populated responsive UI layouts use disposable or mocked content. They verify global folder navigation with admin-only folder controls, protected read-only content, actual sequential upload progress and confirmations, cancellation/partial failures, visible-tag catalogs and bulk changes, and 30-slide preview sizing/scrolling at 1280×900, 1280×720, 390×844, and 320×568. Static checks, production build, versions, compatibility, repository hygiene, and Pi shell syntax pass.

The production advisory audit identified GHSA-wq5f-xc86-pv6w in Sharp 0.35.4. Sharp is pinned to 0.35.5 with its patched native libraries; the repeated audit reports zero known vulnerabilities, and the repeated Node/media/browser checks pass. A clean frozen-lockfile install passes. No other dependency families were updated.

A local Docker build uses a temporary ignored copy of the production Dockerfile, mounting the cloud proxy CA for networked steps and normalizing public source read permissions to match a normal Git checkout. Isolated containers verify health/version/UI, generated administrator login, synthetic image upload/WebP decoding, account/media persistence after container replacement, and stopped-volume backup/restore to a fresh volume. External networking is disabled for the smoke checks; disposable containers and volumes are removed.

The existing compatible engineering review remains current: these changes affect management folder permissions and media upload UI, not player sync, published manifests, or Android updates. Player source and version remain 0.10.13. The GitHub tag workflow independently verifies the original Dockerfile on native AMD64/ARM64 before publishing the versioned and latest images. This milestone includes no live deployment, new APK, or physical-player/long-run performance claim.

## Local server 0.19.1 / player 0.10.13: live data feeds

Checked on 2026-10-06: all 188 Node tests, 92 Python tests, and 28 native Java agent/updater tests passed. Node tests include the real Python-agent integration and feed payload/authentication/permissions, expiry/revocation, limits, publication recipients, and handoff documentation. Python and Android tests verify schema 4, data snapshots after offline restart, and clearing revoked values following a successful online sync. Java tests used the existing host JDK/JUnit fixture, including real Express enrollment.

The data-feed browser check passes for feed creation, one-time tokens, metric/progress/line/bar widgets, live updates without replacing the active frame, lifecycle disposal, and layouts at 1440, 390, and 320 pixels. The library-access browser regression also passes, preserving inherited View/Edit, linked forks, timing/order overrides, tags, and folder moves. Renderer and feed-dialog screenshots were visually reviewed. Lint, typecheck, production web build, version/repository checks, diff hygiene, and the explicit compatibility review pass.

New widgets conditionally emit manifest schema 4 and require player 0.10.13+. Existing playlists retain schema 2/3, and new players accept schemas 1–4 against older servers. Snapshots travel separately from publication revisions and never include integration tokens. The standalone Markdown guide, OpenAPI JSON, Python client, and Copy integration details control provide a complete integration handoff.

This is local source work; no GitHub source push, deployment, APK build/publication, physical TV/Pi acceptance, or long-run hardware performance check is included.

## GitHub milestone 0.19.0: inherited access and library organization

Checked on 2026-10-06: all 179 Node tests passed, including real Python-agent integration, and all 91 Python tests passed. Organization, library-access, and editor-lock browser checks passed using installed Chromium against disposable databases. These cover desktop/phone group and folder management, inherited View access, independent playlist forks, timing/order, bulk tags, image insertion/replacement, and layer locks. Lint, typecheck, formatting of the changed implementation files, the production web build, version/repository/compatibility checks, and three Pi shell syntax checks passed.

A clean frozen-lockfile dependency install passed. The production audit initially identified GHSA-jqcg-44mw-7w3h in proxy-addr 2.0.7; only that transitive dependency was updated to 2.0.8. The repeated 179-test Node suite passed and the repeated production audit reported no known vulnerabilities. Player source and version remain 0.10.12, with unchanged sync and schema 2/3 publication contracts.

A local Docker build passed with a temporary, ignored Dockerfile that mounts the cloud proxy CA during networked steps and normalizes public source-file read permissions to match a normal Git checkout. The production Dockerfile is unchanged. Isolated containers passed health/version/UI checks, seeded-admin login, image upload/WebP decoding, account/media persistence after replacement, and stopped-volume backup/restore into a fresh volume. Requests ran over the container's own loopback interface with its external network disabled. Disposable containers and volumes were removed; no production data was used.

The tagged GitHub workflow must independently validate the original Dockerfile on native AMD64/ARM64 and finish image publication before the registry latest alias advances. Physical Pi/Android playback, manufacturer power behavior, and long-run performance were not retested. No live application deployment or Android Play Store submission is included.

## Local server revision 0.18.1: inherited access and linked playlists

Checked on 2026-10-05: 52 Node server/access checks passed; two optional Python-agent integration checks were skipped because OPENFRAME_PYTHON was not enabled. Lint, typecheck, the production web build, and version/repository/compatibility checks passed. Both organization and library-access browser checks passed using installed Chromium, including desktop/phone layouts, inherited read-only views, user-local forks, timing/order, tagging, folder moves, and access dialog controls. Screenshots were visually reviewed at 1280 and 390 pixels.

The reviewed player contract stays compatible with player 0.10.12: forks are flattened by the server into existing schema 2/3 publications, with ordinary embedded slides, assets, durations, schedules, and transitions. Stable entry IDs and frozen fork draft state stay on the server. Tests verify that master updates preserve published overrides without releasing draft item, name, or transition changes, and that missing master access retains the last valid publication even when a source slide is edited. Existing direct grants retain Edit while hierarchy access becomes View; credentials, sessions, player tokens, and stored publications are preserved.

This is local source work. No deployment or physical Pi/Android playback check is included. Player source and its version remain unchanged.


## Player 0.10.5: automatic update preference

Automatic APK checks can now be disabled per device. The persisted setting defaults off; the Back/Menu action always supports an immediate manual update check. Choosing GitHub or This server remains independent of that preference. The SDK build verifies that the player source compiles and the signed APK metadata matches the player version. No automated tests or physical Android TV checks were run for this small settings change.


## Player 0.10.4: real enrollment and independent GitHub updates

The reported missing pairing code was reproduced: the real server returns HTTP 201 for new enrollment, but the Android agent accepted only HTTP 200. Earlier native fixtures incorrectly returned 200, so their passing results did not establish enrollment compatibility. Correcting that fixture made five of the eight original native tests fail. Player 0.10.4 accepts 201 for enrollment (and legacy 200), keeps sync/media success restricted to 200, preserves a saved pairing code during an initial sync failure, and gives controlled HTTP, webpage, and network diagnostics.

Checked on 2026-10-02: 25 native Java tests passed, including a new integration test that runs the actual Android agent against the real Express API with disposable data. It verifies initial pairing, saved-credential reuse after reopening, and approval with no assigned playlist. The 152 Node tests, 89 Python tests, lint, typecheck, production web build, and repository checks passed. The native updater also discovered and downloaded the published GitHub APK directly through this environment's HTTPS proxy, then verified its checksum.

Updates now default to the fixed GitHub APK folder, independent of the content server version. Tests cover immutable version URLs, metadata that attempts to choose a foreign source, explicit local-server distribution, source binding through download/restoration, redirects, malformed HTML/JSON, bounds, checksum failures, and cancellation. The installation signer/package checks remain in place. The server runtime is unchanged at 0.10.4; the older published server's enrollment and playlist contracts are also preserved.

Install the signed 0.10.4 APK over the existing app once when an old server cannot supply update metadata. Old failed enrollment retries may leave unused pending screens; remove those only if the server's pending-device limit blocks pairing. These checks do not establish physical Android TV installation, permission return, or long-run playback. Gradle dependency access remains unavailable here; native tests use the host JDK and the APK uses the official SDK fallback with the existing release key. The supplied public server could not be probed from this workspace because its outbound proxy denied that hostname; live network/proxy access on the TV remains separate from the reproduced client bug.

## Server 0.10.4 / player 0.10.3: GitHub APK distribution and independent versions

Checked on 2026-10-02: 152 Node tests (including real Python-agent integration), 89 Python tests, and 13 native Java agent/updater tests passed. Typecheck, lint, production build, repository checks, and Pi shell syntax passed. Landing browser checks passed at five viewport widths; the Android download browser check verifies the direct GitHub link and downloaded bytes on desktop/mobile without a local APK or render-time metadata request.

Tests cover separate server/player version bumps, compatibility review invalidation on source/protocol changes, immutable APK archives, monotonic latest updates, idempotent publication to a temporary bare Git repository, symlink rejection, pinned signing identity, actual APK package/version/SDK checks, and the bounded GitHub mirror's cache, redirects, size and checksum enforcement. The existing signed player APK passes SDK signature/package/alignment verification against the public certificate pin. The player runtime and sync/playlist/update wire contracts remain unchanged; the review records server 0.10.4 with player 0.10.3.

APK publication is authorized for the dedicated `android-releases` branch. Source changes, the landing-page deployment, and hosted workflow activation are separate; the workflow needs the existing signing key in Actions secrets after its source reaches GitHub. Gradle lint and a full Gradle build remain unavailable here due to the previously recorded Maven dependency-access failure; the SDK fallback is available. Physical Android TV installation and upgrade acceptance, Docker deployment, and long-run playback have not been validated by these host checks.

## Local revision 0.10.3: Android downloads and update checks

Checked on 2026-10-01: 121 Node tests, 89 Python tests, and 13 native Java agent/updater tests passed. Typecheck, lint, and the production web build passed. The public-download browser test verified unavailable/available states, APK attachment bytes, and desktop/mobile layout. The full landing-page browser suite passed at five viewport widths.

Native update tests cover newer/equal/older versions, incompatible SDK/package, metadata path/size validation, rejected redirects, missing releases, checksum failures, preservation of an existing download after a failed replacement, and cancellation. All Android sources compile against API 35. The 0.10.3 APK is built through the SDK fallback with the existing private release key; signing/alignment and package/provider metadata are checked. Builds now generate a matching `latest.json` for the public download endpoints. No live server deployment or GitHub publication is included.

An end-to-end host smoke check ran the native updater's discovery/download code against the real OpenFrame server routes with the signed 0.10.3 release, then independently verified the downloaded APK signature. The release certificate matches 0.10.2, and archive metadata/checksums match the APK.

The real Android permission/settings-return flow, package-manager signing checks, installer approval/cancellation, and successful in-place replacement still require device testing. Checks on the host do not establish unattended TV reliability. Android requires user approval for installation; 0.10.1/0.10.2 need a manual update once to gain this feature. See [Android acceptance and hosting](android-tv.md).

## Local revision 0.10.2: player startup timer binding

Reproduced the reported **Waiting for connection / Illegal invocation** screen in Chromium with the actual player entrypoint before changing the code. The playback controller stored native browser timer functions as instance methods, passing the controller as their receiver; browsers reject that invocation. Wrapped the default timer calls through `globalThis`, preserving injected clocks used by other tests.

The new browser regression covers pairing, empty playlists, actual playback with browser timers, telemetry, and blank/resume for both the simulated Android bridge and Pi HTTP paths. Both paths pass after the fix. The Node suite now includes a receiver-enforcing timer regression. Android 0.10.2 is rebuilt with the existing private release key for installation over 0.10.1 without clearing app data. Browser testing does not replace validation on the user's Android TV device.

## Local revision 0.10.1: Android TV USB player

Checked on 2026-10-01: 117 Node tests (including Python-agent integration), 89 Python tests, typecheck, lint, and the production web build passed. Eight native Java agent tests passed using JUnit 4.13.2 and Android's JSON implementation: pairing persistence, credential isolation, checksum/atomic publication behavior, offline restart, explicit revocation versus proxy failures, command acknowledgement, telemetry, input limits, and cached weather preservation.

The release APK was compiled against Android API 35, dexed for API 28+, packaged with the shared renderer, aligned, and signed using official Android SDK build-tools 35.0.0. APK signature verification and alignment checks passed. A private local signing key is retained outside version control for future compatible updates. The USB bundle contains the APK, checksum, and installation instructions, with no signing credentials.

Maven Central returned HTTP 429 during Gradle dependency resolution. The checked-in SDK-only fallback produced the APK; Gradle release lint and the complete Gradle build remain unverified in this environment. No emulator or physical Android TV test was performed. USB installation, remote navigation, WebView playback, upgrades, device power/sleep behavior, and long-run performance still require the [Android TV acceptance checklist](android-tv.md#physical-acceptance-checklist). No GitHub publication or deployment was performed.

## GitHub milestone 0.9.0

Checked on 2026-09-30: 112 Node tests (including real Python-agent integration), 85 Python tests, typecheck, lint, production build, version consistency, and repository/documentation checks passed. This milestone preserves local revision 0.8.1 and adds Codex Cloud onboarding/deployment documentation; no application runtime or player behavior changes. Browser suites, an isolated clean install, and a dependency audit were not repeated for this documentation-focused milestone.

Docker is unavailable in this development environment. Consult the actual GitHub Actions run for native AMD64/ARM64 container checks and image-publication status. Physical Pi performance and deployment validation are not claimed. No application deployment or player update is included.

## Pre-publication 0.8.0

Checked on 2026-09-30: 111 Node tests including real Python-agent integration and 85 Python tests passed, along with typecheck, lint, formatting, production build, three Pi shell syntax checks, and version/repository checks. An isolated frozen-lockfile install using the repository's build-script policy passed. The production dependency audit reported no known vulnerabilities. The new access controls and dialog were visually checked against isolated preview data on desktop and phone layouts during revision 0.7.1. The complete browser automation suite was not repeated for this milestone.

Docker is not installed on this machine, so local container and volume-backup/restore acceptance checks remain unavailable. The tagged workflow must pass its native AMD64 and ARM64 container checks before publishing 0.8.0 and latest. Physical Pi and live managed-VPN testing remain outstanding; this milestone does not claim hardware validation or enable managed WireGuard on existing deployments. No screenshots, private preview data, or credentials are included in the publication.

## Pre-publication 0.6.0

Checked on 2026-09-29: 111 Node tests (including Python-agent integration), 85 Python tests, typecheck, lint, formatting, production build, shell syntax, and version/repository checks passed. The landing, account, playlist-picker, transition, weather, screen-setup, player-connectivity/recovery, and first-boot browser suites passed against isolated data; external APIs and player networking were mocked. The production dependency audit identified [GHSA-3pph-fpjx-jg34](https://github.com/advisories/GHSA-3pph-fpjx-jg34); Multer was upgraded to 2.4.0, the first patched version, and the repeated audit found no known vulnerabilities. The publish workflow now assigns both the fixed milestone version and `latest` to the same successful multi-platform image build.

Docker is not installed here, so local image build, AMD64/ARM64 container smoke, and volume-backup tests were unavailable; the tagged GitHub Actions workflow is configured to run both architecture checks before publishing. Physical Pi Zero 2 W resource use and behavior remain unvalidated; see the [hardware checklist](playback-testing.md) before unattended use. Review the actual Actions result after pushing; it determines whether `latest` advances.

The first publication attempt for `v0.6.0` passed the general CI job, but both architecture jobs exposed an outdated smoke test that still expected `/api/setup` to create the administrator. Fresh installations now seed the administrator first, so the API correctly rejects that request. The image publisher did not run; neither the `0.6.0` image nor `latest` was published. The `v0.6.0` source tag remains unchanged. The failed job's diagnostic logs included the one-time credential from its disposable CI database; cleanup removed that database at job end. The corrected check masks that generated credential before any failure-log step. Verify the replacement milestone's Actions run before using its image.

## Local revision 0.5.3

103 Node tests including Python-agent integration and 85 Python tests passed, along with lint, typecheck, formatting, production build, Pi shell syntax, and version/repository checks. New roaming tests cover one-minute cadence, consecutive-scan confirmation, highest-priority and staged promotion, signal/security filtering, exact UTF-8/whitespace SSID matching, hidden probes, disabled profiles, stale edits, connection/approval changes, activation failures, restoration attempts, bounded cooldowns, and scan failures. NetworkManager commands remain mocked.

Recovery browser checks passed at 900/390/320px for mouse/touch dragging, keyboard reordering, cancellation, retained unsaved passwords, save/reload, hidden/open networks, conflicts, pause/resume, cached offline playback, and blanking. First-boot form regressions also passed; screenshots were inspected. Physical Pi scans, network switching, restoration timing, HDMI continuity, and unattended reliability require the [hardware checklist](player-recovery.md#validation-before-unattended-use). No Docker test, deployment, dependency audit, or GitHub push was performed. Update the complete player source and setup web assets, then restart the recovery service or reboot; updating the home-server container alone does not update this behavior.

## Local revision 0.5.2

103 Node tests including Python-agent integration and 71 Python tests passed, along with lint, typecheck, formatting, production build, Pi shell syntax, and version/repository checks. New Python coverage uses temporary real keyfiles and mocked NetworkManager commands for imported-profile inventory, secret-free responses, password retention/replacement, hidden/open profiles, priority persistence, static IP preservation, stale/invalid input rejection, unrelated-profile preservation, rollback, country application on reconnect, and authenticated pause-preserving portal saves.

Recovery browser checks passed at 900/390/320px for adding/editing/removing/reordering networks, save and reload, retained/cleared password fields, hidden/open settings, save conflicts with retained drafts, all pause choices, explicit resume, offline playback, and blanking. The first-boot form regression also passed. Screenshots were inspected. Radio operations, actual NetworkManager profile loading, regulatory-domain changes, fallback timing, power-loss recovery, and physical Pi Wi-Fi/HDMI behavior still need the [hardware checklist](player-recovery.md#validation-before-unattended-use). No Docker test, deployment, dependency audit, or GitHub push was performed. Install the updated complete player directory; the local hotspot UI is not hosted by the home-server container.

## Local revision 0.5.1

103 Node tests (including real Python-agent integration), 58 Python tests, lint, typecheck, formatting, production build, shell syntax, and version/repository checks passed. New tests cover transition validation/publication isolation, complete-frame readiness, full display timing after animations, two-frame bounds over repeated loops, cancellation on publication/rotation/expiration/blanking, reduced-motion/cut fallbacks, and animation disposal/watchdog behavior.

Isolated browser checks passed for transition controls and saved settings at 1280/390/320px, decoded photo/text/clock layers, native whole-frame animation targets, fade/slide midpoint pixels, portrait rotation, and cleanup. Screenshots were inspected. Weather, playlist selection/duplicate confirmation, and player connectivity/recovery browser regressions passed. The updated local server reports 0.5.1. No GitHub push, Docker/deployment test, dependency audit, or physical Pi performance/soak test was performed. Server updates do not update installed player code; see [player compatibility](user-guide.md#prepared-playback).

## GitHub milestone 0.5.0

Documentation-only milestone checked on 2026-09-17: the README was reduced from 3,376 to 319 words, detailed usage and Pi installation instructions were preserved in dedicated guides, and affected links were updated. Repository/version checks, 93 Node tests (including Python-agent integration), 58 Python tests, typecheck, lint, formatting, production build, shell syntax, and an isolated frozen-lockfile install passed. The production dependency audit reported no known vulnerabilities. No behavior, dependency, configuration, or data-format changes were made; browser/hardware tests were not repeated for this documentation revision. Docker remains unavailable locally. Consult [Actions](https://github.com/veRoduS/OpenFrame/actions) for this tag's remote container checks and publication result.

## GitHub milestone 0.4.0

Pre-publication checks on 2026-09-17: 93 Node tests (including Python-agent integration), 58 Python tests, typecheck, lint, formatting, production build, three Pi shell syntax checks, version/repository checks, and an isolated frozen-lockfile install passed. The production dependency audit reported no known vulnerabilities. Weather, setup/connectivity/recovery, first-boot form, and screen-setup browser suites passed with isolated or mocked data. This milestone preserves the four local patch commits below.

Docker is unavailable on this development machine; native AMD64/ARM64 container checks and image publication are performed by the tagged [Actions workflow](https://github.com/veRoduS/OpenFrame/actions). Consult the actual run for remote results; local checks do not establish workflow success. Physical Pi radio switching, QR scanning, HDMI smoothness, and Zero 2 W memory/soak tests remain unvalidated. No deployment or hardware-tested SD-card image is included. Update the complete player directory along with the server for the new recovery and weather features; see the compatibility and rollback notes in the [changelog](../CHANGELOG.md).

## Local revision 0.3.4

Checked on 2026-09-17: 93 Node tests (including Python-agent integration), 58 Python tests, typecheck, lint, formatting, production build, shell syntax, and version/repository checks passed. Weather coverage includes ZIP validation, leading zeros, bounded cache/deduplication and request throttling, administrator authorization, malformed/oversized responses, independent forecast/observation retention, missing-temperature station fallback, six-hour windows, timezone labels, unit conversion, icon mapping, deferred timers/disposal, and the agent's static icon module and offline persistence.

Browser checks passed for ZIP lookup and error preservation, current/six-hour controls, bundled icon geometry, units, resizing, saved settings, editor layouts at 1280/390/320px, and both player views at 1280/390px. Cached weather refreshes preserve the visible frame; weather/icon requests never leave the local player origin. Blanking, two-frame bounds, and the setup/connectivity/recovery regression also passed. Screenshots were inspected. Fixtures use isolated data and fake weather. Separate read-only live ZIP lookup, NWS station-list, and latest-observation checks for Chicago returned HTTP 200 with expected fields. No Docker/Pi hardware test, deployment, dependency audit, or GitHub push was performed. Update the complete player directory before using these settings.

## Local revision 0.3.3

Checked on 2026-09-16: 88 Node tests (including Python-agent integration), 57 Python tests, typecheck, lint, formatting, production build, shell syntax, and version/repository checks passed. Weather tests cover location/request deduplication, persisted cache reuse, retry backoff and last-known data, request/destination/response bounds, concurrency/capacity, authenticated API access, approval and publication isolation, independent weather updates, units, stale/expired formatting, deferred widget timers and cleanup, and agent offline persistence. The agent's static module allowlist now includes weather and clock modules.

The weather browser suite passed at 1280/390/320px for editor controls, resize handles, units, saving, text fitting, and responsive layout, plus player weather refresh without replacing the visible frame, offline content, two-frame bounds, and blanking. The first-boot/connectivity/recovery browser regression also passed. Screenshots were inspected. Browser weather tests use injected NWS fixtures and an isolated database. Separate read-only live NWS points and hourly-forecast requests for the Chicago example both returned HTTP 200 with the expected fields. This is not a physical-Pi performance or long-term NWS availability test. No Docker/hardware test, deployment, dependency audit, or GitHub push was performed.

## Local revision 0.3.2

Checked on 2026-09-16: 81 Node tests (including Python-agent integration), 56 Python tests, typecheck, lint, formatting, production build, shell syntax, and version/repository checks passed. New recovery coverage includes each monotonic pause deadline, indefinite pause, invalid inputs, expiry/submission ordering, restart defaults, protected pause/resume endpoints, and retaining the hotspot past its original deadline until resumed. Privileged networking remains mocked.

Browser checks passed for the branded first-boot display at 1920x1080 and 800x480 plus 390px, all three setup stages, cached playback and connection indicators, and the recovery page at 900/390/320px. Recovery tests exercise all four pause choices, reload persistence, preserving in-progress edits when pausing, explicit resume, failed pause responses, and replacement Wi-Fi submission while paused. The first-boot phone-form regression also passed at 900/390/320px. Screenshots were inspected. QR credentials are fake fixtures; native QR generation/scanning and actual Pi radio switching remain untested. Complete the expanded [hardware recovery checks](player-recovery.md#validation-before-unattended-use) before unattended use. No GitHub push, device deployment, or new dependency audit was performed.

## Local revision 0.3.1

Checked on 2026-09-16: 81 Node tests (including Python-agent integration), 49 Python tests, typecheck, lint, formatting, build, shell syntax, and version/repository checks passed. The added coverage includes encrypted recovery credentials and access control, cached-playback connectivity/retry state, hidden profile construction, outage grace/retry timing, reserved firewall cleanup, and recovery form boundaries.

Browser checks cover the real isolated admin API and credential reveal/hide at 1280/390/320px, the setup display at 1920x1080 and 800x480 plus mobile, approval state, unchanged visible frames during server/agent interruption, subtle offline indicator and blanking, and recovery form submission. Screenshots were inspected. The QR fixture contains fake credentials and was generated by a test-only QR library; the native Pi `qrencode` binary was not run here. Network operations remain mocked: radio switching, hidden SSID association, DHCP/firewall isolation, physical QR scanning, and uninterrupted Pi playback require the [recovery acceptance checks](player-recovery.md#validation-before-unattended-use). No GitHub push or device deployment was performed for this revision.

## GitHub milestone 0.3.0

Pre-publication checks on 2026-09-13: 80 Node tests (zero skips, including Python-agent integration), 40 Python tests, typecheck, lint, formatting, production build, shell syntax, version/repository checks, and an isolated frozen-lockfile install passed. The production dependency audit reported no known vulnerabilities. Screen-setup and first-boot-form browser regressions passed at desktop and phone widths using isolated data and mocked networking.

This milestone preserves both local patch commits. See [Actions](https://github.com/veRoduS/OpenFrame/actions) for CI and image-publication results; local checks do not establish remote success. Docker is unavailable locally. Live managed networking, image building, Pi boot, and hardware performance remain experimental and unvalidated, as described in the [acceptance checklist](managed-wireguard.md#acceptance-checks). No hardware-tested SD-card image is being published.

## Local revision 0.2.2

Checked on 2026-09-12, locally only. Optional managed WireGuard and hotspot onboarding are experimental, not a published appliance release.

- 80 Node tests passed, zero skipped, including real Python-agent integration and injected managed-VPN approval, allocation, retry, outage, revocation, and identity-pinning cases.
- 40 Python tests passed. First-boot country/AP commands, route guarding, public-to-private pairing preservation, enrollment retries, portal request boundaries, and existing agent/import paths use mocked privileged networking.
- Typecheck, lint, formatting, production build, three Pi shell syntax checks, version consistency, repository hygiene, documentation links, and Compose/CI YAML parsing passed.
- First-boot phone form passed at 900/390/320px. Screen setup/import/export and managed-status layouts passed at 1280/390/320px using an ephemeral database and fake credentials. Playlist picker regression passed at the same three sizes against mocked APIs. Screenshots were visually inspected for the phone form and setup views.
- The normal local preview reports version 0.2.2. No VPN service, router change, image publication, GitHub push, or deployment was performed.

Docker is unavailable in this Windows environment. Live WireGuard/iptables/network-namespace behavior, hotspot radio switching, image chroot/package installation, fresh Pi boot, and physical Zero 2 W/Pi 4/5 performance remain untested. CI's new helper build/binary checks have not been run remotely for this local revision. Complete the [managed VPN acceptance checklist](managed-wireguard.md#acceptance-checks), including forced-helper-failure recovery, before unattended use. No new dependency audit or independent security audit was performed for this revision.

## GitHub milestone 0.2.0

Local checks for the first GitHub milestone: 67 Node tests (including real Python-agent integration), 32 Python tests, lint, typecheck, production build, version/repository checks, and production dependency audit passed. The production audit reported zero advisories at check time.

The new workflow adds native AMD64 and ARM64 Docker health, persistence, SQLite startup, and image-codec checks before image publication. Consult the [actual Actions runs](https://github.com/veRoduS/OpenFrame/actions) for remote results; adding a workflow is not proof it passed. Physical Pi testing remains outstanding. This milestone builds a server container and Compose artifact, not a tested SD-card image or containerized HDMI kiosk.

## Local baseline 0.1.1

Local release-preparation revision: **0.1.1**, checked on **2026-09-09**. These results describe this source revision, not a published GitHub release or a certified appliance image.

| Check | Result |
| --- | --- |
| Node test suite with real Python agent integration | 65 passed, zero skips |
| Python agent and WireGuard provisioning suite | 32 passed; system networking mocked |
| TypeScript, Oxlint, production Vite build | Passed |
| Isolated locked dependency installation | Passed on Windows with Node 24 / pnpm 11.19.0 |
| Playlist picker browser regression | Passed at 1280px, 390px, and 320px using Edge with mocked API fixtures |
| Local server health | HTTP 200, version 0.1.1 |
| Package/player/changelog consistency | Passed |
| Candidate-file hygiene and local documentation links | Passed; not a comprehensive secret scan |
| Pi shell syntax and Compose/CI YAML parsing | Passed; not runtime validation |
| npm advisory audit through pnpm, including development dependencies | Zero reported advisories at check time; not a security audit |

## Still required

- Execute the newly added GitHub CI workflow after the first approved publication.
- Build/start Docker on a Docker host and rehearse volume backup/restore and upgrades. Docker was not available in this development environment.
- Provision and soak-test a physical Raspberry Pi/Zero 2 W, including real networking, display timing, memory, and offline reboot behavior.
- Validate actual Cloudflare and WireGuard deployments; unit/integration test doubles are not proof of those external services.
- Review staged content and dependency licenses, configure a real Git author/repository, and approve the milestone before publishing.

Repeat the [release checklist](releases.md#pre-publication-checklist) for every milestone. Do not reuse this dated record as evidence for a later version.
