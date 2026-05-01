#!/usr/bin/env bash
# Backup diario de la base SQLite (rotación 14 días)
set -euo pipefail
TS=$(date +%Y%m%d-%H%M%S)
DATA_DIR=${DATA_DIR:-./data}
DEST="$DATA_DIR/backups"
mkdir -p "$DEST"
sqlite3 "$DATA_DIR/convive.db" ".backup '$DEST/convive-$TS.db'"
find "$DEST" -type f -mtime +14 -delete
echo "[backup] $DEST/convive-$TS.db"
