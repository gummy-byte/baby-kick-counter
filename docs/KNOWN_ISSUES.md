# Known Issues

## Resolved

### 2026-12-31 — Widget taps (e.g. 5/10) not reflected when opening PWA (showing 1/10)
- **Root Cause:** Four compounding sync issues between the iPhone Scriptable widget, server, and Safari PWA:
  1. `KickCounterView` did not fetch `/api/active-session` on mount or `pageshow` (only on `visibilitychange`/`focus`, with no retry or polling), and its `PUT /api/active-session` lacked `keepalive: true` and blindly overwrote server state with potentially stale browser state.
  2. The Scriptable widget used a short `2s` timeout for `POST /api/widget/action`, skipped flushing `pendingOps` during `buildWidget()` when `justActed < 5s`, and cleared the entire `cache.pendingOps = []` upon response—causing rapid taps to drop in-flight ops or remain unsynced locally.
  3. The `bar` and `dashboard` widget styles did not display the `pendingCount` queued indicator while active, hiding timed-out syncs.
  4. `applyWidgetOperations` only deduplicated by millisecond timestamp rather than unique operation IDs.
- **Resolution:** Added atomic `POST /api/active-session` (`keepalive: true`) and stale-overwrite protection on `PUT /api/active-session`, added `op.id` deduplication in `applyWidgetOperations`, upgraded Scriptable widget to race-safe `sentIds` pruning + `6s` timeout + automatic flush on render + visible `Queued (N)` status across all 4 styles, and added mount/`pageshow`/wake-retry/5s polling in `KickCounterView`. Verified with regression tests.

### 2026-12-30 — `better-sqlite3` `node-gyp` build failed in `node:22-bookworm-slim`
- **Root Cause:** The `deps` stage used `node:22-bookworm-slim`, which lacks `python3`, `make`, and `g++`, causing `better-sqlite3` compilation to fail when falling back to `node-gyp`.
- **Resolution:** Switched `deps` and `builder` stages in `Dockerfile` to `node:22-bookworm` (which includes build tools out-of-the-box) while keeping `runner` on `node:22-bookworm-slim`.

### 2026-12-30 — Mobile scrolling and modal overflow issues
- **Root Cause:** Expanding tap ripples could trigger horizontal overflow on narrow mobile viewports, `<dialog>` modals lacked `max-height`/`overflow-y: auto` for short screens or open mobile keyboards, the History trend chart wrapper had an unnecessary `overflow-x-auto` capture container, and bottom clearance was static `pb-28` without `env(safe-area-inset-bottom)` scroll padding.
- **Resolution:** Added `overflow-x: clip` and `scroll-padding-bottom` on `html`/`body` in `src/app/globals.css`, introduced `.safe-pb-nav` bottom clearance across all views, removed the nested `overflow-x-auto` wrapper around the responsive SVG chart in `HistoryView.tsx`, and added `max-h-[calc(100dvh-2rem)] overflow-y-auto` to `<dialog>` modals.

### 2026-12-30 — Next.js 16 Turbopack failed with CommonJS vs ESM mismatch
- **Root Cause:** `npm init -y` initialized `package.json` with `"type": "commonjs"`, causing Next.js 16 Turbopack to reject ESM `import`/`export` syntax across `.ts`/`.tsx` modules.
- **Resolution:** Updated `"type": "module"` in `package.json`. Verified `next build` and Vitest succeed cleanly.
