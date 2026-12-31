# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Added
- Initialized project workspace and design specification (`docs/PROJECT_CONTEXT.md`, `PENDING_TASKS.md`, `docs/KNOWN_ISSUES.md`, `RECOMMENDATIONS.md`, `README.md`, `.gitignore`) from the architecture interview.
- Initialized Next.js 16 (App Router, TypeScript, Tailwind CSS v4), Vitest coverage setup (`vitest.config.mts`), `.env.example`, and environment configuration validation (`src/lib/env.ts`).
- Configured SQLite (`better-sqlite3` + Drizzle ORM) schema and lazy auto-migrating database connector (`src/db/schema.ts`, `src/db/index.ts`, `src/lib/sessions-repo.ts`).
- Implemented HMAC-SHA256 signed `HttpOnly` cookie authentication (`src/lib/auth.ts`, `src/lib/server-auth.ts`, `src/proxy.ts`) and REST API routes for auth, sessions, settings, health, and CSV export (`src/app/api/**`).
- Implemented core pure modules for timestamp-based Count-to-10 session timing (`src/lib/session-timer.ts`), location-agnostic gestational age math (`src/lib/gestational.ts`), and trend/CSV analytics (`src/lib/trends.ts`).
- Added iOS Safari PWA manifest, generated PNG icons (`public/apple-touch-icon.png`, `public/icons/icon-192.png`, `public/icons/icon-512.png`), safe-area layout styling, and FOUC-free light/dark theme support (`src/app/layout.tsx`, `src/app/globals.css`, `src/components/ThemeSync.tsx`).
- Built UI routes and components: private household login (`src/app/login/page.tsx`), primary Count-to-10 tap counter with 2-hour check-in and wrap-up dialog (`src/app/page.tsx`, `src/components/KickCounterView.tsx`, `src/components/SessionWrapUpDialog.tsx`), History & Trends (`src/app/history/page.tsx`, `src/components/HistoryView.tsx`), OB-GYN printable/PDF & CSV report (`src/app/report/page.tsx`, `src/components/DoctorReportView.tsx`), and Settings/EDD tracker (`src/app/settings/page.tsx`, `src/components/SettingsView.tsx`).
- Added unit and API integration test suite (`tests/**`) reaching 92.33% statement coverage across core logic, database, and API routes.
- Added production `Dockerfile`, `docker-compose.yml`, `.dockerignore`, and VPS reverse-proxy guide (`docs/DEPLOYMENT.md`).
- Added GitHub Actions CI/CD workflow (`.github/workflows/deploy.yml`) to run typecheck, tests, build, and automatic SSH + Docker Compose deployment on pushes to `main`.
- Added iPhone Scriptable widget support: bearer-token-secured `GET /api/widget/summary`, `POST/DELETE /api/widget/token`, auto-upgrading `widget_token` SQLite column, and one-tap copyable Scriptable widget generator in Settings (`src/components/WidgetSetupCard.tsx`).
- Added interactive local-first iPhone Home Screen widget counting (Scriptable 1.8+ / iOS 17+): SQLite `active_session` table, two-way `GET/PUT /api/active-session` PWA sync, bearer-token-secured `POST /api/widget/action` supporting offline batch operation queues with idempotency and auto-completion at target kicks, live native `applyTimerStyle()` widget timer, and `+1 Kick` / `Undo` / `Done` interactive widget buttons.
- Added 4 selectable iPhone Scriptable 1.8+ widget layout styles (`Ring + Bar`, `Progress Bar`, `Minimal`, and `Dashboard`) with live theme-aware visual previews in Settings (`src/components/WidgetSetupCard.tsx`) and dedicated copyable scripts (`src/lib/widget-script.ts`).

### Changed
- Updated `.github/workflows/deploy.yml` to support `host:port` parsing in `VPS_HOST`, run `ssh-keyscan` + `StrictHostKeyChecking=no`, add a Docker CI build job, and wait for the `baby-kick-counter` container healthcheck after deploy.
- Changed default host bind port in `docker-compose.yml` and `docs/DEPLOYMENT.md` from `3000` to `3001`.

### Fixed
- Fixed widget-to-PWA active session count desync (e.g., 5 widget taps showing as 1 in the browser) by switching PWA taps to atomic `POST /api/active-session` (`keepalive: true`), guarding `PUT /api/active-session` against stale lower-count overwrites, adding `op.id` deduplication, fixing the Scriptable `pendingOps` rapid-tap race condition + raising timeout from 2s to 6s + surfacing `Queued (N)` on all 4 styles, and pulling fresh server state on mount, `pageshow`, wake retry, and 5s intervals in `KickCounterView`.
- Switched `Dockerfile` `deps` and `builder` stages to `node:22-bookworm` so `better-sqlite3` compiles cleanly with preinstalled build tools (`python3`, `make`, `g++`) while keeping `runner` slim.
- Improved mobile scrolling across pages and modal dialogs (`overflow-x: clip`, `scroll-padding-bottom`, `.safe-pb-nav` safe-area clearance, scrollable `<dialog>` sheets, and removed nested scroll trapping on the History chart SVG).
