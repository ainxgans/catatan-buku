#!/usr/bin/env bash
# Build Vite PWA dan publish ke /var/www/buku.ainxgans.my.id (disajikan Caddy).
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
NODE_BIN="$(find /home/ubuntu/.fnm/node-versions -maxdepth 3 -type f -name node -path '*/installation/bin/node' 2>/dev/null | sort -V | tail -n1 || true)"
if [ -n "$NODE_BIN" ]; then
    export PATH="$(dirname "$NODE_BIN"):$PATH"
fi

cd "$REPO_DIR"

if [ "$NO_PULL" -eq 0 ]; then
    echo "==> Pulling latest from origin"
    git pull --ff-only
fi

echo "==> Installing dependencies"
npm ci --no-audit --no-fund

echo "==> Building site with Vite"
npm run build

echo "==> Publishing to $WEB_ROOT"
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
