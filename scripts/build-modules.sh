#!/usr/bin/env bash
# Genera tarballs distribuibles de todos los módulos en modules-source/.
# Cada tarball está pensado para subirse como GitHub Release de su propio repo
# (cuando los módulos se separen) o para instalarse localmente vía file://.
#
# Estructura de salida:
#   dist-modules/
#     module-<id>-<version>.tar.gz
#     index.json     ← catálogo simple para el marketplace local
#
# El tarball NO incluye client/ por ahora (carga dinámica de UI llegará en
# fase futura). Solo: module.json, index.js, migrations/, routes/, services/.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/modules-source"
OUT="$ROOT/dist-modules"

rm -rf "$OUT"
mkdir -p "$OUT"

CATALOG_JSON='{"version":1,"modules":['
FIRST=1

for MOD_DIR in "$SRC"/*/; do
  ID=$(basename "$MOD_DIR")
  # Saltamos directorios que empiezan con _ (ej: _template)
  [[ "$ID" == _* ]] && continue
  MANIFEST="$MOD_DIR/module.json"
  [ -f "$MANIFEST" ] || { echo "skip $ID (no module.json)"; continue; }

  VERSION=$(grep -oE '"version"[[:space:]]*:[[:space:]]*"[^"]+"' "$MANIFEST" | head -1 | cut -d'"' -f4)
  NAME=$(grep -oE '"name"[[:space:]]*:[[:space:]]*"[^"]+"' "$MANIFEST" | head -1 | cut -d'"' -f4)
  DESC=$(grep -oE '"description"[[:space:]]*:[[:space:]]*"[^"]+"' "$MANIFEST" | head -1 | cut -d'"' -f4 || echo '')
  ICON=$(grep -oE '"icon"[[:space:]]*:[[:space:]]*"[^"]+"' "$MANIFEST" | head -1 | cut -d'"' -f4 || echo '')
  TAR="$OUT/module-${ID}-${VERSION}.tar.gz"

  # Empaquetamos solo los archivos necesarios; excluimos client/ y tests.
  tar -czf "$TAR" -C "$SRC" \
    --exclude="$ID/client" \
    --exclude="$ID/*.test.js" \
    --exclude="$ID/**/*.test.js" \
    --exclude="$ID/node_modules" \
    --exclude="$ID/.github" \
    --exclude="$ID/README.md" \
    --exclude="$ID/LICENSE" \
    "$ID"

  SIZE=$(stat --printf="%s" "$TAR")
  echo "  ✓ $ID v$VERSION → $(basename "$TAR") (${SIZE} bytes)"

  [ $FIRST -eq 0 ] && CATALOG_JSON+=','
  FIRST=0
  CATALOG_JSON+="{\"id\":\"$ID\",\"name\":\"$NAME\",\"version\":\"$VERSION\",\"description\":\"$DESC\",\"icon\":\"$ICON\",\"file\":\"module-${ID}-${VERSION}.tar.gz\"}"
done

CATALOG_JSON+=']}'
echo "$CATALOG_JSON" | python3 -m json.tool > "$OUT/index.json"

echo
echo "[build-modules] hecho: $OUT"
ls -la "$OUT"
