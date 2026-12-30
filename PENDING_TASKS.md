# Pending Tasks

## Phase 1: Project Initialization & Database
- [x] Initialize Next.js (App Router, TypeScript, Tailwind CSS) project and testing setup (Vitest / Playwright, targeting >= 80% coverage on core logic and API routes).
- [x] Configure SQLite database (`better-sqlite3` + Drizzle ORM) with schema for `settings` (due date, household auth config) and `kick_sessions` / `kick_events`.
- [x] Implement `.env.example` and environment config validation.

## Phase 2: Private Household Auth & PWA Foundation
- [x] Implement simple private household login (4-digit PIN or username/password via env vars) with long-lived signed `HttpOnly` session cookie.
- [x] Configure iOS Safari PWA support (`manifest.json`, `apple-touch-icon`, `viewport-fit=cover`, safe-area CSS utilities, and warm/dark-mode-friendly color palette).

## Phase 3: Core Count-to-10 Counter
- [x] Build background-safe `localStorage` active-session state manager (stores `startedAt`, pause intervals, and kick timestamps so phone lock/app switch never loses or drifts elapsed time).
- [x] Build the primary Counter screen with a single giant tap target, visual ripple feedback, `0/10` → `10/10` progress indicator, elapsed timer, Undo, Pause/Resume, and Finish Early controls.
- [x] Add gentle, non-alarming 2-hour check-in banner when a session reaches 2 hours before 10 movements.
- [x] Add post-session wrap-up sheet with optional quick tags (*After meal*, *Morning*, *Bedtime*, etc.) and short notes, synced to SQLite via API.

## Phase 4: Pregnancy Context, Trends & Doctor Export
- [x] Add Settings screen for Estimated Due Date (EDD) so the home header displays current gestational week and day (e.g., `32w 4d`).
- [x] Build History & Trends view showing chronological sessions, time-to-10-kicks trend chart, and best-time-of-day pattern summary.
- [x] Build OB-GYN Doctor Export: printable/PDF-ready summary view (`@media print`) and CSV download endpoint.

## Phase 5: Testing & VPS Deployment
- [x] Add comprehensive unit and API integration tests (minimum 80% coverage for session state, gestational math, auth, and API handlers).
- [x] Create production `Dockerfile` (multi-stage standalone Next.js build) and `docker-compose.yml` with persistent SQLite volume and reverse-proxy instructions (Caddy / Nginx / Traefik).
- [x] Add GitHub Actions workflow (`.github/workflows/deploy.yml`) for automated CI verification and VPS deployment on `main`.
- [ ] Verify production Docker image build on a host with free Docker disk space (local standalone production server smoke test passed; local Docker VM hit `ENOSPC` during `npm ci`) and run live mobile/iOS Safari PWA test over HTTPS.

## Phase 6: Interactive iPhone Home Screen Widget
- [x] Add SQLite `active_session` persistence and `/api/active-session` + `/api/widget/action` endpoints for two-way widget/PWA sync.
- [x] Upgrade Scriptable 1.8+ widget script with local-first `FileManager.local()` caching, offline tap queue, live native timer, and interactive `+1 Kick` / `Undo` / `Finish` buttons.
- [x] Sync `KickCounterView` with `/api/active-session` on mount, tap, and visibility resume, and verify >= 80% test coverage.
- [x] Add 4 selectable iPhone Scriptable 1.8+ widget styles (`ring`, `bar`, `minimal`, `dashboard`) with live visual previews in Settings and dedicated copyable scripts.
