# Project Context

## Overview

**Baby Kick Counter** is a calm, private, mobile-first Progressive Web App (PWA) built for iPhone home screen use so an expectant mother can track fetal movements daily using the Count-to-10 method without paywalls. It is self-hosted on a personal VPS with Docker Compose and SQLite.

## Tech Stack

- **Framework:** Next.js (TypeScript, App Router)
- **Styling:** Tailwind CSS (warm, calm pastel/neutral aesthetic with dark-mode support for nighttime counting)
- **Database:** SQLite (`better-sqlite3` + Drizzle ORM) persisted via Docker volume
- **Testing:** Vitest (minimum 80% test coverage target on business logic and API routes)
- **Deployment:** Docker + Docker Compose behind a reverse proxy (Caddy / Nginx / Traefik) over HTTPS

## Architecture

- **iOS PWA Layer (`public/manifest.json`, `app/layout.tsx`):** Configured with `viewport-fit=cover`, `apple-touch-icon`, and `env(safe-area-inset-*)` layout spacing for iPhone Safari home screen installation.
- **Timestamp-Based Session Engine (`lib/session-timer.ts`):** Active counting state (`startedAt`, `pausedAt`, `totalPausedMs`, `kicks[]`) lives in `localStorage` and computes elapsed duration from timestamps rather than interval ticks, ensuring phone locks or iOS background suspension never lose taps or drift the timer.
- **API & Persistence (`app/api/**`, `db/`):**
  - `POST /api/auth/login` & `POST /api/auth/logout`: Private household authentication using an environment-configured passcode/credentials and an HMAC-signed, long-lived `HttpOnly` cookie.
  - `GET/POST /api/sessions` & `PATCH/DELETE /api/sessions/[id]`: CRUD for Count-to-10 sessions, individual kick timestamps, tags, and notes.
  - `GET/PUT /api/settings`: Stores Estimated Due Date (EDD) and UI preferences (e.g., theme/sound feedback).
  - `GET/POST/DELETE /api/widget/*`: Token-secured `GET /api/widget/summary`, interactive `POST /api/widget/action` (supports single or offline-queued batch `tap`/`undo`/`finish`/`discard` ops with auto-completion), and authenticated token management (`POST/DELETE /api/widget/token`) for iOS Scriptable 1.8+ Home/Lock Screen widgets.
  - `GET/PUT /api/active-session`: Cookie-authenticated active session sync endpoint bridging `localStorage` in the Safari PWA with SQLite `active_session` so widget taps and PWA taps stay in sync.
  - `GET /api/export/csv`: Exports session history in CSV format alongside a printable/PDF-ready web summary route.
- **UI Views (`app/`):**
  - **Counter (Home):** Single giant tap button (auto-starts session on first tap), visual ripple feedback, `0/10` → `10/10` progress display, live elapsed timer, Undo, Pause/Resume, Finish Early, gentle 2-hour check-in banner, and post-session tag/note sheet.
  - **History & Trends:** Chronological list, time-to-10-kicks trend chart, and best-time-of-day pattern summary.
  - **Doctor Report:** Print-optimized summary page (`@media print` -> Save as PDF) + CSV export button.
  - **Settings:** Due date (EDD) configuration, gestational week/day readout, and sign-out.

## Key Decisions

| Date       | Decision                                                        | Reasoning                                                                                  |
| ---------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 2026-12-30 | Mobile-first iOS Safari PWA                                     | Home screen feel without App Store friction; instant updates from VPS.                     |
| 2026-12-30 | Count-to-10 session workflow with 2-hour gentle check-in        | Standard clinical kick-counting model; simple and clear without unnecessary complexity.     |
| 2026-12-30 | Single giant tap button + Undo, Pause, Finish Early, post-tags  | Effortless one-handed or eyes-closed tapping while keeping rich context optional after.    |
| 2026-12-30 | Timestamp-based `localStorage` active session                   | Prevents timer drift or lost counts when iPhone screen locks or Safari suspends tabs.      |
| 2026-12-30 | v1 scope: History/trends, EDD week tracker, PDF/CSV export      | Covers everything needed for daily reassurance and OB-GYN appointments without bloat.        |
| 2026-12-30 | Private household auth with long-lived `HttpOnly` cookie        | Keeps personal data private on public VPS while avoiding repeated login friction.          |
| 2026-12-30 | Next.js (TypeScript) + Tailwind CSS + SQLite                    | Single full-stack codebase with minimal ops overhead and easy Docker deployment.           |
| 2026-12-30 | Docker Compose + reverse proxy with persistent SQLite volume    | Clean, portable VPS deployment with HTTPS required for PWA installation.                   |
| 2026-12-30 | Warm, calm minimal English UI + dark-mode support               | Comfortable and soothing for both daytime and late-night counting sessions.                |
| 2026-12-30 | HTTP POST + local-first queue for Scriptable 1.8+ widget (not WebSockets) | iOS WidgetKit terminates the widget process immediately after each tap and Scriptable lacks a `WebSocket` API; local `FileManager.local()` caching + single fast `POST /api/widget/action` over HTTP/2 gives near-instant updates with offline resilience. |

## Environment Notes

- **Project Location:** `/Users/syamim/Documents/Vibe App/baby-kick-counter`
- **HTTPS Requirement:** iOS Safari requires HTTPS (provided by Caddy/Nginx/Traefik on the VPS) for full PWA installation and secure `HttpOnly` cookies.

## Current State

- **Completed:** Full v1 implementation (Next.js 16 App Router, TypeScript, Tailwind CSS v4, SQLite/Drizzle ORM, HMAC `HttpOnly` auth via `src/proxy.ts`, iOS Safari PWA setup, Count-to-10 counter with `localStorage` timestamp engine, 2-hour check-in, post-session wrap-up dialog, History & Trends chart, OB-GYN print/PDF + CSV export, Settings/EDD gestational tracker, Vitest unit & API suite >90% coverage, and multi-stage Docker + Compose deployment).
- **Next:** Deploy to VPS behind HTTPS reverse proxy and install onto iPhone Home Screen per `docs/DEPLOYMENT.md`.
