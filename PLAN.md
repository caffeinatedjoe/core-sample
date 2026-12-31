# Plan

Reliability first, then simplicity. Each stage ends with tests, a short review, and a stop for a person to try it. Do not start the next stage in the same change.

## Stage 1 — Basic PWA

This stage.

- App shell and iPhone layout: safe areas, keyboard, light and dark from the system, earthy palette.
- Web manifest and a service worker that caches the shell so the installed app can launch offline.
- Local editor with source and rendered preview. (core-sample-shell-v30 replaced both with one Live Preview surface, and moved the notes into an Obsidian-style sidebar with a separate Settings screen. v31 aligned the sidebar and Settings to Obsidian. v32 puts Search at the top of the sidebar, adds the format toolbar above the keyboard, and continues lists on Enter. v33 pins that toolbar to the visual viewport's bottom and turns the sync flag into a 44pt attention dot. See [docs/live-preview.md](docs/live-preview.md).)
- IndexedDB. Save as you type (debounced) and flush when the page hides. Request persistent storage.
- Create a note, open a note, restore the last opened note.
- Checklist taps in the preview update the source without moving the cursor or opening the keyboard.
- Wikilinks between notes that already exist on the device.
- App icon: isometric core sample, strata that read as stacked pages. SVG plus the PNG sizes iOS needs, including 180×180.
- Tests for render, checklist toggle, wikilink parsing, and persistence across a reopened database.
- GitHub Actions: test, then deploy `app/` to Pages.

Not in this stage: folders, rename, move, delete, search, import/export, GitHub login, sync.

Stop here so Joe can install it on his iPhone.

## Stage 2 — Notes on the device

- File browser built from paths: nested folders, expand and collapse, one-tap open, back to the current note.
- New folder, rename, move, delete. Confirm before a destructive action.
- Search by filename and by content, offline.
- Recent notes.
- Import, export, and backup of the local database.
- Still no GitHub.

## Stage 3 — GitHub connection

Implemented as manual connect, download, and one-file push and pull. Stage 4's debounce, remote polling, retry, and status machine are not part of this.

- Cloudflare Worker that forwards only the device-code and token endpoints. No client secret. No token logging. Allowlist those endpoints and the app origin.
- Checklist for Joe: free Cloudflare account, GitHub OAuth app with device flow, Worker deploy.
- Device flow from the PWA. Token stays in IndexedDB.
- A device code is polled for its token once. The token and the end of the pending flow are one write. A `/user` 401 is rechecked before Sign in again, and the last sign-in failure is shown in the sheet (core-sample-shell-v29).
- Choose repo, branch, and notes root (default: repo root).
- Initial download. Store each file's blob SHA.
- Basic push and pull of one file at a time.
- Repo API calls go straight to `api.github.com`.
- Disconnect GitHub without deleting notes. A separate confirmed action erases the local copy.

## Stage 4 — Automatic sync

Implemented in core-sample-shell-v23. Conflict resolution is Stage 5.

- Separate the local-save clock (Stage 1) from a 2–5 second sync debounce.
- Mark notes dirty. Batch a few edits into one commit. Check the remote before writing.
- While the app is open, look for remote changes about every 60 seconds, and also on foreground, network return, and page hide.
- Do not promise background sync on iOS. Reconcile on the next launch.
- Retry with backoff. Respect rate limits.
- Status: Synced, Syncing, Offline, Changes pending, Conflict, Authentication required, Sync failed. Never show Synced until the remote write has succeeded.
- A failed push keeps the local note and the pending operation.

## Stage 5 — Conflicts

Implemented in core-sample-shell-v25. Vault safety fixes for Welcome uploads, trash restore, rename ghosts, and leftover conflict copies shipped in core-sample-shell-v26. Exact conflict-copy matching, GitHub text for pre-v26 conflicts, the empty-save guard, ancestry-based remote deletes, and an undo toast that no longer covers rows shipped in core-sample-shell-v27. Coexisting with Obsidian Git on a computer (race retries rebuilt on the new head, dot-folders left alone, merge-safe deletes), a busy Resolve button, a 15 second limit on loading GitHub's text, and an honest offline state for pre-v26 conflicts shipped in core-sample-shell-v28. The screen is described in [docs/conflict-ui.md](docs/conflict-ui.md).

- Keep base, local, and remote. Three-way merge.
- Local-only pushes. Remote-only pulls. Non-overlapping edits auto-merge. Identical edits collapse.
- Overlapping edits keep both sides (markers or a conflict copy). A screen to inspect and resolve.
- Stale SHA: refresh, merge on the new head, and retry a limited number of times with backoff; then stay pending and retry later. A race alone is never an error or a conflict.
- Never overwrite a local change that the remote did not include.

## Stage 6 — Polish

- Pass the spec's "done when" list on a real iPhone: install, keyboard, persistence, foreground sync, recovery after suspend.
- Offline tests filled in for the sync queue.
- Docs: install, GitHub auth, troubleshooting, and a clear warning that clearing Safari website data deletes local notes.
- Confirm the only server is the free relay, and that no tokens or notes were committed.

## v34 — Dataview TASK queries

Implemented as core-sample-shell-v34. A ` ```dataview ` TASK block in Live Preview is a read-only widget while the caret is outside it, and the raw query while the caret is inside. Checking a result toggles that line in its source note through the existing save path. The query note's text is never rewritten by rendering.

- Task index from IndexedDB, then incremental updates for local edits, sync, deletes, and renames.
- DQL subset: TASK, FROM (folder, #tag, and/or), WHERE (completed, contains, file fields, ==/!=, &&/||/!), SORT, GROUP BY file, LIMIT. Anything else shows the raw block plus "Not supported in Core Sample yet".
- No network at query time. No tokens, no vault contents in tests.

## v35 — Attachments

Implemented as core-sample-shell-v35, with the rename/sync fix in core-sample-shell-v35.1 and the sign-in token race fix plus diagnostics in core-sample-shell-v35.2. See [docs/attachments.md](docs/attachments.md).

- Sidebar lists non-Markdown files from the GitHub tree (`kind: 'binary'` stubs, no byte download at startup). Images open the existing viewer; other types show name, size, and "Can't preview this file type".
- Bytes are fetched on first view or embed render and cached in the `images` store.
- Live Preview still draws `![[name.png]]` / `![[name.png|300]]` / `![](relative/path.png)`. Wikilink resolution is exact path, unique basename, then closest to the note.
- Paste and the format-bar Image picker write original bytes locally, insert a shortest `![[filename]]`, and upload through the Git Data blob API as base64. Paths follow Custom Attachment Location v0.0.9 defaults. Note rename also renames `assets/<basename>/` when that folder exists. Unchanged attachment moves reuse the existing GitHub blob sha; one unresolvable binary does not hold the rest of the commit.
- Attachment Manager is ignored. Core Sample does not write `app.json`.

## v36 — Live Preview richness

Implemented as core-sample-shell-v36. See [docs/live-preview.md](docs/live-preview.md).

- GFM pipe tables render as a table; tap a cell to edit it. Untouched cells and the delimiter row stay byte for byte.
- `> [!type]` / `> [!type] Title` callouts render as a block; the source comes back when the caret is in the quote.
- `$…$` and `$$…$$` render as MathML from a small offline TeX subset.
- `![[Note]]`, `![[Note#Heading]]`, and `![[Note#^block]]` embed the other note in a box. Images still use `embeds.js`.
- Frontmatter is a Properties panel. Editing one key rewrites only that value.
- A few fence languages get token colors. Unknown languages stay plain.
- Heading sections fold. The folded set is stored in IndexedDB `editorFolds` for that path.

## v37 — Untitled new note

Implemented as core-sample-shell-v37. The sidebar new-document control creates a blank note immediately, the way Obsidian names unsaved files.

- Basename is the first free name in `Untitled`, `Untitled 1`, `Untitled 2`, … (space before the number; gaps filled; case-sensitive path match against local files and the saved vault index).
- File content is exactly `""`. No heading, frontmatter, or starter line.
- The note is written through the existing create/save/sync path (`dirty`, `origin: 'user'`), then opened with the editor focused and the drawer closed.
- Top-left new note lands in the vault root. A folder row's New note still creates in that folder.

## v38 — Strikethrough through nested links

Implemented as core-sample-shell-v38. Live Preview `~~…~~` also paints nested link and wikilink widgets, so struck link text shows `text-decoration: line-through` the way Obsidian and GFM do. Source stays byte-identical.

## v39 — Rename from the note title

Implemented as core-sample-shell-v39. Tapping the open note's title edits the file name in place, through the same rename as the sidebar. Empty, unchanged, and Escape restore the title. A collision or a rejected character keeps the field and shows the existing rename error.

## v40 — Acknowledge in-flight edits

Implemented as core-sample-shell-v40. A successful GitHub write records that blob SHA as the note's base even if the user typed more while the ref update was in flight. The newer local text stays, stays dirty, and syncs on the next pass. A local save merges remote metadata instead of replacing the whole record, so a stale editor snapshot cannot restore the old base.

## v41 — Third home screen icon

Implemented as core-sample-shell-v41. Replaces the v2/v11 icon with Joe's third concept: a stacked purple and teal cylinder with linked notes on a dark tile. The v3 source stays next to the earlier sources. Icons are `icon-v41-*`.

## v42 — Document comments (display)

Implemented as core-sample-shell-v42. Notes that use the Obsidian Document Comments format (`<!--c:ID-->…<!--/c:ID-->` plus a `<!--co:ID …-->` thread) hide those markers in Live Preview, highlight the anchored text, and strip the markup from rendered Markdown. The on-disk format is the plugin's (v0.1.19). Markers inside code are ignored. Copy omits the markup. Partial deletes keep markers whole. Removing the highlighted text leaves the thread as an orphan. Resolved comments stay unhighlighted unless Settings → Comments → Show resolved is on.

## v43 — Document comments (view and reply)

Implemented as core-sample-shell-v43. A header chip shows the open-comment count and opens a list. Tapping a highlight in reading mode opens that thread; in the editor a floating pill does. The sheet is half-height, drags to full, and the reply composer sits above the keyboard. Writes go through editor transactions. Comment name (default `me`) is a setting.

## v44 — Comment touch and sheet drag

Implemented as core-sample-shell-v44. Swipe-scroll starting on a comment highlight no longer opens the thread sheet or edit pill; only a real tap does. The comment sheet grab handle and header drag to half, full, or dismiss, with touch-action disabled behind the drag. Thread entries render as chat bubbles (own vs other alignment, grouped senders, hashed author tints, unread dots and list badges from IndexedDB last-seen timestamps).

## v45 — Document comments (create and manage)

Implemented as core-sample-shell-v45. The format bar adds 💬. Sending from the composer creates anchors and the first entry in one editor transaction; cancel closes a draft without writing. With no selection, the current line’s text is used, skipping leading list, quote, and heading markers. Creation is disabled inside tables and fenced or indented code. Anchor rules match Document Comments v0.1.19, including U+200B before markers at line starts when needed. Entry ⋯ and long-press menus support edit (own entries), delete, and react. Reactions serialize as `+👍 me` and `+@N emoji names`. The sheet header can delete a comment while keeping the highlighted text. Orphans offer Delete and Re-anchor (select text, then Attach here). Resolve and list tabs update after each write. All changes use editor transactions.

## v46 — Comment sheet safe area at full height

Implemented as core-sample-shell-v47. A full-height comment list or thread sheet stops below the top safe inset so the grab handle, entire header row, and Close control stay out from under the notch and status bar. In `display-mode: standalone`, `--safe-top` is `max(env(safe-area-inset-top), 47px)` so a Home Screen PWA still clears the status bar when env reads 0. Drag snapping uses the same cap.

## v48 — Comment sheet compositor drag

Implemented as core-sample-shell-v48. The comment sheet tracks the finger with transform-only motion during a drag (one height measure at pointer down, requestAnimationFrame coalescing, no duplicate touch handlers). Release eases to half, full, or dismiss; the v46 safe-area top cap is unchanged.

## v49 — Comment sheet chrome, free-height drag, and long-press actions

Implemented as core-sample-shell-v49. The thread header keeps only previous/next arrows (hidden at the ends or when there is one comment). Close, resolve, more, back, the quote button, and per-entry ⋯ are gone. Quoted text sits in the thread; swipe down closes; press-and-hold on a bubble opens an iOS-style action sheet (react, edit, delete reply, resolve/reopen, re-anchor, delete). Drag has no minimum clamp, rests at the released height, snaps full when thrown up or near the top, and closes when thrown down or pulled past 25%. Focusing the composer snaps to full and stays above the keyboard.

## v50 — Single-row comment sheet chrome

Implemented as core-sample-shell-v50. The grabber pill and prev/next arrows share one 44pt chrome row. The head overlays that row so hidden arrows no longer reserve a second row of height. Thread content starts immediately below the chrome in both single- and multi-comment threads, without a layout shift when the arrows toggle.

## v51 — Comment sheet composer pinned during drag

Implemented as core-sample-shell-v51. While the sheet card moves with `translateY` at full drag height, the reply composer counter-translates so it stays on the visible bottom edge (iOS sheet pattern). Chrome and composer heights are measured once at pointer down; snap animation eases both transforms together. The composer stacks above the thread with an opaque surface background.

## v52 — Comment sheet overlay chrome and composer inset

Implemented as core-sample-shell-v52. The grabber row is an absolute overlay so the thread and list scroll from the card top under a surface gradient. Bottom safe-area and keyboard inset sit on the composer with an opaque surface fill below it so thread bubbles never show through during drag or snap. Thread spacing follows an 8pt grid (grouped bubbles, quote line, composer hairline).

## v53 — Comment sheet composer styling

Implemented as core-sample-shell-v53. The reply bar uses an 8pt grid with pill field (36px resting height), a circular send control with up-arrow icon and 44pt hit target, and keyboard padding that keeps 8px above the inset. Send disables when the draft is empty (except in edit mode).

## v70 — First-run onboarding

Implemented as core-sample-shell-v70 (shell cache later bumped to v71 for CSS). A brand-new device with no local notes and no GitHub token sees a full-screen setup flow: where notes are now, where they should live, optional folder/zip import, GitHub connect or new private repo, sample vault, and an install nudge. Existing profiles (seeded, notes, or a token) never see it. Settings → Sync → Set up sync restarts at the source question. Mid-flow answers persist across reload.

## v72 — Animated Add to Home Screen guide

Replaces the static install SVG with a looping, single-timeline demo of Share → Add to Home Screen → Add → Home Screen icon. Platform detection covers iPhone/iPad Safari (including Version/26+ Share-or-More wording), Chrome on iPhone, Android install prompt and menu browsers, FxiOS/EdgiOS, and in-app browsers. Reduced motion shows a static composition. Captions are a real ordered list; the illustration is aria-hidden.

## v73 — A2HS guide visual polish

Cropped large-iPhone frame, measured touch targets, in-place sheet→confirm cross-slide, Home Screen dock, fixed real-screen pointer only when confidence is high. iOS 26+ demos Compact More → Share (pointer omitted; layout is ambiguous) with View More / Find Add to Home Screen wording.

## v74 — A2HS crop, shadow, and spacing

Separates drop-shadow from the crop mask so the phone's rounded corners are not boxed. Bottom-crop note content sits above the toolbar on a distinct screen surface. Compact Safari chrome is an inset capsule; the Home Screen grid uses four shrinking columns aligned with the dock. Share-sheet rows are a quiet grouped list. Captions and the storage note share one 8px spacing scale and the phone's width. Shell cache v75: crop mask stops use `black` so `app.css` still has no `#000`.

## v72 — Built-in GitHub client id and relay

Onboarding sign-in is one "Sign in with GitHub" button. The public device-flow client id and relay ship in `github-defaults.js`. Settings → Advanced keeps optional overrides; empty means the default. Existing saved values and signed-in sessions stay as they are.

## Scripted vault pass

Replaces the agent-driven live-vault tap-through. An anonymized fixture in `test/fixtures/vault/` is served by the local fake GitHub. Node checks cover sync (first download, edit/push, pull, conflict, Trash restore), sign-in (device flow, overlapping polls, 401 recheck, last-4 log, Sign in again), attachments (sidebar, embeds, paste/Image paths, folder rename with reused blob shas, missing blob skip), and Dataview TASK rollups. Playwright WebKit iPhone-13 standalone flows sign in, open the sidebar, edit with the format bar, add an image, create and rename an Untitled note from its title, add a comment and reply, and render a table and callout, each confirmed against the fake GitHub. It runs as a step of the CI `test` job after `npm test`, reusing the same WebKit install, with a pass/fail summary. It does not open Joe's private vault and does not use real GitHub OAuth.

## Priority when a stage gets crowded

If a change adds a second place to store a note, or a second way to sync, cut it back. Data safety beats a smoother-looking screen.
