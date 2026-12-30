# Known Issues

## Resolved

### 2026-12-30 — Mobile scrolling and modal overflow issues
- **Root Cause:** Expanding tap ripples could trigger horizontal overflow on narrow mobile viewports, `<dialog>` modals lacked `max-height`/`overflow-y: auto` for short screens or open mobile keyboards, the History trend chart wrapper had an unnecessary `overflow-x-auto` capture container, and bottom clearance was static `pb-28` without `env(safe-area-inset-bottom)` scroll padding.
- **Resolution:** Added `overflow-x: clip` and `scroll-padding-bottom` on `html`/`body` in `src/app/globals.css`, introduced `.safe-pb-nav` bottom clearance across all views, removed the nested `overflow-x-auto` wrapper around the responsive SVG chart in `HistoryView.tsx`, and added `max-h-[calc(100dvh-2rem)] overflow-y-auto` to `<dialog>` modals.

### 2026-12-30 — Next.js 16 Turbopack failed with CommonJS vs ESM mismatch
- **Root Cause:** `npm init -y` initialized `package.json` with `"type": "commonjs"`, causing Next.js 16 Turbopack to reject ESM `import`/`export` syntax across `.ts`/`.tsx` modules.
- **Resolution:** Updated `"type": "module"` in `package.json`. Verified `next build` and Vitest succeed cleanly.
