# Baby Kick Counter

A calm, private, mobile-first Progressive Web App (PWA) for iPhone home screen use to track fetal movements using the Count-to-10 method, self-hosted on a VPS via Docker Compose + SQLite.

## Features

- **Count-to-10 Kick Counter:** One giant tap target (auto-starts on first tap), visual ripple feedback, `0/10` → `10/10` circular progress ring, live elapsed timer, Undo, Pause/Resume, Finish Early, and a gentle 2-hour check-in notice.
- **iPhone PWA Ergonomics:** Configured for iOS Safari home screen installation (`viewport-fit=cover`, safe-area padding, `apple-touch-icon`, and `localStorage` timestamp-based active session persistence so locking the phone never loses progress or drifts the timer).
- **Post-Session Context:** Optional quick tags (*After meal*, *Morning*, *Bedtime*, etc.) and short notes synced to SQLite.
- **Gestational Week Tracker:** Calculates current pregnancy week, day, and trimester from the configured Estimated Due Date (EDD).
- **History & Pattern Trends:** Session log, time-to-10-kicks trend chart, and best-time-of-day insights.
- **Doctor Visit Export:** Print/PDF-ready summary view (`@media print`) and CSV download (`/api/export/csv`).
- **Private Household Auth:** Passcode/PIN or username + password login backed by an HMAC-SHA256 signed, long-lived `HttpOnly` cookie.

## Quick Start (Local Development)

```bash
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:3000` and unlock with the passcode configured in `.env` (defaults to `1234` in development).

## Verification & Testing

```bash
npm run typecheck
npm run test:coverage
npm run build
```

## VPS Production Deployment

See [Deployment & Reverse Proxy Guide](docs/DEPLOYMENT.md) for Docker Compose, Caddy/Nginx/Traefik HTTPS setup, and iPhone Home Screen installation.

## Documentation

- [Project Context & Specification](docs/PROJECT_CONTEXT.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Pending Tasks](PENDING_TASKS.md)
- [Changelog](CHANGELOG.md)
- [Known Issues](docs/KNOWN_ISSUES.md)
- [Recommendations](RECOMMENDATIONS.md)
