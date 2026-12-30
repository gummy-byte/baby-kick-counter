# VPS Deployment & Reverse Proxy Guide

Baby Kick Counter is packaged as a standalone Next.js container backed by SQLite in `/app/data`.

## 1. Prepare Environment Variables

Copy `.env.example` to `.env` on your VPS and set private household credentials:

```bash
cp .env.example .env
```

Generate a strong signing secret:

```bash
openssl rand -hex 32
```

Set at least `AUTH_PASSCODE` (or `AUTH_PASSWORD`) and `AUTH_SECRET` in `.env`.

## 2. Build and Start with Docker Compose

```bash
docker compose up -d --build
```

Verify container health:

```bash
docker compose ps
curl -fsS http://127.0.0.1:3001/api/health
```

Your SQLite database is stored in the named Docker volume `baby_kick_data` (`/app/data/baby-kick-counter.db`).

## 3. Configure HTTPS Reverse Proxy

iOS Safari requires HTTPS for full PWA installation (`Add to Home Screen`) and `Secure` `HttpOnly` session cookies.

### Option A: Caddy (Recommended — automatic Let's Encrypt HTTPS)

```caddyfile
kicks.yourdomain.com {
    reverse_proxy 127.0.0.1:3001
}
```

### Option B: Nginx + Certbot

```nginx
server {
    listen 443 ssl http2;
    server_name kicks.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/kicks.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/kicks.yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Option C: Traefik Labels

Attach `traefik.enable=true`, `traefik.http.routers.kicks.rule=Host(\`kicks.yourdomain.com\`)`, and `traefik.http.services.kicks.loadbalancer.server.port=3000` to the service in `docker-compose.yml`.

## 4. Automatic Deployment with GitHub Actions (`main` branch)

The workflow at `.github/workflows/deploy.yml` runs `typecheck`, `test:coverage`, and `next build` on every push to `main` (and via manual **Run workflow** dispatch), then connects to your VPS over SSH to pull `main` and run `docker compose up -d --build`.

### One-time VPS Prep

1. Clone this repository onto your VPS (e.g. `/opt/baby-kick-counter`) and create `.env` inside that folder.
2. Ensure your VPS user can run `docker compose` (either root or a user in the `docker` group).
3. Generate a dedicated SSH deploy key pair if you don't already have one:
   ```bash
   ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/baby_kick_deploy -N ""
   cat ~/.ssh/baby_kick_deploy.pub >> ~/.ssh/authorized_keys
   ```

### GitHub Repository Secrets

In your GitHub repository → **Settings → Secrets and variables → Actions**, add:

| Secret | Required | Example / Notes |
| --- | --- | --- |
| `VPS_HOST` | Yes | Your VPS IP or domain (e.g. `203.0.113.10`) |
| `VPS_USER` | Yes | SSH user on the VPS (e.g. `deploy` or `root`) |
| `VPS_SSH_KEY` | Yes | Private key contents (e.g. `~/.ssh/baby_kick_deploy`) |
| `VPS_APP_DIR` | Yes | Absolute path to repo on VPS (e.g. `/opt/baby-kick-counter`) |
| `VPS_PORT` | No | Custom SSH port if not `22` |
| `VPS_KNOWN_HOSTS` | No | Output of `ssh-keyscan -H your-vps-ip` for strict host verification |

## 5. Install on iPhone Home Screen

1. Open `https://kicks.yourdomain.com` in **Safari** on iPhone.
2. Sign in with your household passcode (stored in a long-lived `HttpOnly` cookie).
3. Tap **Share** (`□↑`) → **Add to Home Screen**.
4. Launch from the home screen icon for a calm, full-screen standalone experience.
