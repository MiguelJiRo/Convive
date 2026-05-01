#!/usr/bin/env bash
# Setup inicial: genera secrets en .env y certificados mkcert si están disponibles.
# Idempotente: solo escribe si faltan valores.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [ ! -f .env ]; then
  cp .env.example .env
  echo "[setup] .env creado desde .env.example"
fi

ensure_secret() {
  local key=$1
  local current
  current=$(grep -E "^${key}=" .env | head -1 | cut -d= -f2- || echo '')
  if [ -z "$current" ] || [[ "$current" == change-me* ]]; then
    local val
    val=$(openssl rand -hex 32 2>/dev/null || head -c 64 /dev/urandom | base64 | tr -d '\n=+/' | head -c 64)
    sed -i.bak "s|^${key}=.*|${key}=${val}|" .env && rm -f .env.bak
    echo "[setup] ${key} generado"
  fi
}

ensure_secret JWT_SECRET
ensure_secret REFRESH_SECRET

DOMAIN=$(grep -E '^CADDY_DOMAIN=' .env | head -1 | cut -d= -f2- || echo 'convive.lan')
DOMAIN=${DOMAIN:-convive.lan}

mkdir -p caddy/certs data/uploads data/backups

if [ ! -f "caddy/certs/${DOMAIN}.pem" ] || [ ! -f "caddy/certs/${DOMAIN}-key.pem" ]; then
  if command -v mkcert >/dev/null 2>&1; then
    echo "[setup] generando cert mkcert para ${DOMAIN}"
    mkcert -install >/dev/null 2>&1 || true
    (cd caddy/certs && mkcert -cert-file "${DOMAIN}.pem" -key-file "${DOMAIN}-key.pem" "${DOMAIN}" "localhost" "127.0.0.1") \
      || echo "[setup] mkcert falló (continuamos; Caddy emitirá un cert autofirmado)"
  else
    echo "[setup] mkcert no instalado. Caddy usará su CA interna (autofirmado)."
    echo "        Instala mkcert si quieres certs aceptados sin warnings:"
    echo "        sudo apt install libnss3-tools && curl -L https://github.com/FiloSottile/mkcert/releases/latest/download/mkcert-v1.4.4-linux-amd64 -o /usr/local/bin/mkcert && chmod +x /usr/local/bin/mkcert"
  fi
fi

echo "[setup] OK. Edita .env si quieres ajustar dominio/Telegram, y ejecuta:"
echo "        docker compose up -d --build"
