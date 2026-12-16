#!/usr/bin/env bash
# Build frontend + backend catatan-buku, jalankan PostgreSQL/API via Docker Compose,
# lalu publish frontend statis ke /var/www/buku.ainxgans.my.id (disajikan Caddy).
# Usage: ./deploy.sh [--no-pull]
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WEB_ROOT="/var/www/buku.ainxgans.my.id"
DOMAIN="buku.ainxgans.my.id"
NO_PULL=0

if [ "${1:-}" = "--no-pull" ]; then
    NO_PULL=1
fi

# Cron tidak memuat .zshrc/.bashrc; pastikan Node/npm dari fnm ada di PATH.
NODE_BIN="$(find /home/ubuntu/.fnm/node-versions -maxdepth 4 -type f -name node -path '*/installation/bin/node' 2>/dev/null | sort -V | tail -n1 || true)"
if [ -n "$NODE_BIN" ]; then
    export PATH="$(dirname "$NODE_BIN"):$PATH"
fi

cd "$REPO_DIR"

if [ "$NO_PULL" -eq 0 ]; then
    echo "==> Pulling latest from origin"
    git pull --ff-only
fi

if [ ! -f .env ]; then
    echo "ERROR: .env tidak ditemukan. Salin .env.example lalu sesuaikan konfigurasinya."
    exit 1
fi

echo "==> Installing frontend dependencies"
npm ci --no-audit --no-fund

echo "==> Building frontend with Vite"
npm run build

echo "==> Building backend (Go)"
make build-backend

echo "==> Starting PostgreSQL + API"
docker compose up -d --build
docker compose ps

API_PORT="$(grep -E '^API_HOST_PORT=' .env | cut -d= -f2 | tr -d ' ' || true)"
API_PORT="${API_PORT:-8080}"
echo "==> Waiting for API health check on 127.0.0.1:${API_PORT}"
API_HEALTHY=0
for _ in $(seq 1 30); do
    if curl -fsS "http://127.0.0.1:${API_PORT}/health" >/dev/null 2>&1; then
        API_HEALTHY=1
        break
    fi
    sleep 1
done
if [ "$API_HEALTHY" -ne 1 ]; then
    echo "ERROR: API tidak sehat setelah 30 detik. Cek 'docker compose logs api'."
    docker compose logs --tail=50 api || true
    exit 1
fi
echo "==> API health OK"

echo "==> Publishing frontend to $WEB_ROOT"
sudo -n mkdir -p "$WEB_ROOT"
sudo -n chown "$(id -un):$(id -gn)" "$WEB_ROOT"
find "$WEB_ROOT" -mindepth 1 -delete
cp -a dist/. "$WEB_ROOT/"
find "$WEB_ROOT" -type d -exec chmod 755 {} +
find "$WEB_ROOT" -type f -exec chmod 644 {} +

echo "==> Reloading Caddy"
if ! sudo -n systemctl reload caddy; then
    echo "WARNING: reload Caddy gagal, file statis tetap tersaji dari disk."
fi

echo "==> Done: https://$DOMAIN"
