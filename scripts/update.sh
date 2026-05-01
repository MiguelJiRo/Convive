#!/usr/bin/env bash
# Pull + rebuild + up. Las migraciones se ejecutan al arrancar el server.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

git fetch --all --prune
git pull --ff-only

# Backup automático antes de actualizar
if [ -f data/convive.db ]; then
  TS=$(date +%Y%m%d-%H%M%S)
  mkdir -p data/backups
  cp data/convive.db "data/backups/convive-pre-update-${TS}.db"
  echo "[update] backup en data/backups/convive-pre-update-${TS}.db"
fi

docker compose pull
docker compose build
docker compose up -d --remove-orphans

echo "[update] hecho"
docker compose ps
