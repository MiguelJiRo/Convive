<p align="center">
  <a href="https://github.com/convive-ecosystem">
    <img src="https://avatars.githubusercontent.com/u/280977621?s=200&v=4" alt="Convive Ecosystem" width="120" height="120" />
  </a>
</p>

<h1 align="center">Convive</h1>

<p align="center">
  Núcleo del <a href="https://github.com/convive-ecosystem">ecosistema Convive</a> — todo-en-uno para hogares compartidos.
</p>

App **todo-en-uno para el hogar compartido**: finanzas, tareas, listas de compra, recurrencias, presupuestos y más, en una sola plataforma autoalojada en la red local.

---

## Objetivos

- **Una sola app** para gestionar todo lo que pasa en un hogar compartido (pareja, piso, familia).
- **Self-hosted** en un LXC/VM (pensado para Proxmox), accesible solo desde la red local (LAN).
- **Stack moderno**: React + Node/Express + SQLite, todo en Docker.
- **Sin dependencias en la nube**: privacidad total, datos en casa.
- **PWA** instalable desde el móvil (Web Push opcional).
- **Arquitectura modular**: funcionalidades extra como plugins instalables.

---

## Stack tecnológico

| Capa            | Tecnología                                              |
|-----------------|---------------------------------------------------------|
| Frontend        | React 18 + Vite + React Router 6 + Tailwind CSS 3       |
| State / data    | TanStack Query (React Query) + Context API              |
| UI              | shadcn/ui + Lucide icons + Recharts                     |
| Backend         | Node.js 20 + Express 4 (ES Modules)                     |
| BBDD            | SQLite (better-sqlite3) con WAL                         |
| Auth            | JWT (access + refresh en cookie HttpOnly) + bcrypt      |
| Notificaciones  | Telegram Bot + Web Push (PWA, opcional)                 |
| Reverse proxy   | Caddy (HTTPS local con cert autofirmado vía mkcert)     |
| Contenedores    | Docker + Docker Compose                                 |
| Despliegue      | LXC en Proxmox (Debian 12) con Docker dentro            |

---

## Estructura del repo

```
Convive/
├── README.md
├── apps/
│   ├── client/                 ← React + Vite + Tailwind
│   └── server/                 ← Express + SQLite + sistema de plugins
├── caddy/                      ← Caddyfile + certs locales (mkcert)
├── data/                       ← volumen persistente (SQLite, uploads, backups)
├── scripts/
│   ├── setup.sh                ← bootstrap inicial (genera secrets, certs)
│   ├── update.sh               ← actualiza imagen y reinicia
│   └── backup.sh               ← backup rotado a 14 días
├── docker-compose.yml
├── docker-compose.dev.yml
└── .env.example
```

---

## Funcionalidades

### Núcleo
- Auth con JWT + refresh token en cookie HttpOnly
- Hogares: crear, unirse por código, miembros y roles
- Categorías por defecto + CRUD
- Tareas con tablero Kanban (drag & drop), subtareas, asignación, rollover mensual
- Notificaciones in-app
- Sistema de plugins: módulos se instalan/desinstalan desde la UI o por CLI

### Módulos disponibles
Los módulos viven en repos independientes dentro de la organización [`convive-ecosystem`](https://github.com/convive-ecosystem) y se instalan desde la app (Ajustes → Módulos):

- [**module-expenses**](https://github.com/convive-ecosystem/module-expenses) — Gastos con splits (50/50, equal, %, custom), recibos, ciclo claim/confirm
- [**module-recurring-expenses**](https://github.com/convive-ecosystem/module-recurring-expenses) — Gastos recurrentes con cron nocturno + ejecución manual
- [**module-shopping**](https://github.com/convive-ecosystem/module-shopping) — Listas de compra múltiples, items, conversión "compra → gasto"
- [**module-settlements**](https://github.com/convive-ecosystem/module-settlements) — Liquidaciones manuales y sugerencia óptima
- [**module-budgets**](https://github.com/convive-ecosystem/module-budgets) — Presupuestos por categoría con barras de progreso (verde/ámbar/rojo)
- [**module-analytics**](https://github.com/convive-ecosystem/module-analytics) — Análisis por categoría, tendencia y comparativa
- [**module-telegram-notifications**](https://github.com/convive-ecosystem/module-telegram-notifications) — Bot de Telegram para avisos

Para crear un módulo nuevo, parte de [`module-template`](https://github.com/convive-ecosystem/module-template) y publica releases con tag `vX.Y.Z`.

---

## Arranque rápido (modo dev, sin Docker)

```bash
# Backend
cd apps/server
cp .env.example .env             # ajusta JWT_SECRET y REFRESH_SECRET
npm install
npm run migrate                  # crea data/convive.db
npm run dev                      # http://localhost:3001

# Frontend (otra terminal)
cd apps/client
npm install
npm run dev                      # http://localhost:5173 (proxy /api → :3001)
```

Abre http://localhost:5173, regístrate y crea un hogar.

## Arranque con Docker (similar a producción)

```bash
cp .env.example .env             # configura secrets
docker compose up -d --build
```

Frontend servido por Caddy en `https://convive.lan`.

---

## Tests

```bash
cd apps/server
npm test                         # vitest
```

CI ejecuta tests del server + lint/build del cliente en cada push y PR (ver `.github/workflows/ci.yml`).

---

## Variables de entorno clave

| Variable             | Descripción                                       |
|----------------------|---------------------------------------------------|
| `JWT_SECRET`         | Firma de access tokens (≥ 32 chars)               |
| `REFRESH_SECRET`     | Firma de refresh tokens                           |
| `DATA_DIR`           | Carpeta SQLite + uploads (default `./data`)       |
| `CORS_ORIGIN`        | Origen permitido por CORS                         |
| `CADDY_DOMAIN`       | Dominio LAN (default `convive.lan`)               |
| `TELEGRAM_BOT_TOKEN` | Bot de Telegram (opcional, módulo)                |
| `VAPID_PUBLIC/PRIVATE` | Web Push para PWA (opcional)                    |

Plantilla completa en [.env.example](.env.example).

---

## Estado del desarrollo

- **Fase 2 — MVP** ✅ — auth, hogares, gastos, tareas, listas, liquidaciones, notificaciones, analíticas
- **Fase 3 — v1** ✅ (parcial) — recurrencias (gastos y tareas), subtareas, presupuestos, despliegue Proxmox
- **Fase 4 — v2** 🔜 — inventario, calendario de eventos, mantenimiento, OCR de recibos, export PDF/CSV

---

## Contribuir

¿Encontraste un bug, tienes una idea o quieres añadir un módulo nuevo al ecosistema?

- **Bugs y mejoras del núcleo** → [issues de este repo](https://github.com/MiguelJiRo/Convive/issues).
- **Módulos** → cada uno vive en su propio repo bajo [`convive-ecosystem`](https://github.com/convive-ecosystem). Para uno nuevo, parte de [`module-template`](https://github.com/convive-ecosystem/module-template) y publica releases con tag `vX.Y.Z`.
- **Pull requests** → bienvenidas. Si tocas el núcleo, intenta acompañarlas de un test (vitest en `apps/server`).

---

## Licencia

[MIT](LICENSE) © MiguelJiRo
