# Convive

App **todo-en-uno para el hogar compartido**: finanzas, tareas, lista de compras, inventario, calendario y más, en una sola plataforma autoalojada en Proxmox dentro de la red local.

---

## Objetivos

- **Una sola app** para gestionar todo lo que pasa en un hogar compartido (pareja, piso, familia).
- **Self-hosted** en un LXC/VM de Proxmox, accesible solo desde la red local (LAN).
- **Stack moderno**: React + Node/Express + SQLite, todo en Docker.
- **Sin dependencias en la nube**: privacidad total, datos en casa.
- **PWA** instalable desde el móvil para notificaciones push y acceso rápido.

---

## Stack tecnológico

| Capa            | Tecnología                                              |
|-----------------|---------------------------------------------------------|
| Frontend        | React 18 + Vite + React Router 6 + Tailwind CSS 3       |
| State / data    | TanStack Query (React Query) + Context API              |
| UI              | shadcn/ui + Lucide icons + Recharts                     |
| Backend         | Node.js 20 + Express 4 (ES Modules)                     |
| BBDD            | SQLite (better-sqlite3) con WAL                         |
| Auth            | JWT + bcrypt                                            |
| Notificaciones  | Telegram Bot + Web Push (PWA)                           |
| Reverse proxy   | Caddy o Nginx (HTTPS local con cert autofirmado)        |
| Contenedores    | Docker + Docker Compose                                 |
| Despliegue      | LXC en Proxmox (Debian 12) con Docker dentro            |

---

## Estructura del repo (planificada)

```
Convive/
├── README.md                    ← este archivo
├── docs/                        ← documentación de diseño
│   ├── ARCHITECTURE.md
│   ├── FEATURES.md
│   ├── DATA_MODEL.md
│   ├── API.md
│   ├── ROADMAP.md
│   ├── DEPLOYMENT_PROXMOX.md
│   └── DECISIONS.md             ← ADRs (decisiones de arquitectura)
├── apps/
│   ├── client/                  ← React + Vite + Tailwind
│   └── server/                  ← Express + SQLite
├── data/                        ← volumen persistente (SQLite, uploads)
├── docker-compose.yml
├── docker-compose.dev.yml
├── Caddyfile                    ← reverse proxy
└── .env.example
```

---

## Estado actual

**Fase 0 — Diseño y planificación.** Solo documentación. No hay código todavía.

Siguiente paso: aprobar `docs/FEATURES.md` y `docs/DATA_MODEL.md`, luego scaffolding del monorepo.

---

## Acceso rápido a docs

- [Arquitectura](docs/ARCHITECTURE.md)
- [Funcionalidades](docs/FEATURES.md)
- [Modelo de datos](docs/DATA_MODEL.md)
- [API](docs/API.md)
- [Roadmap](docs/ROADMAP.md)
- [Despliegue en Proxmox](docs/DEPLOYMENT_PROXMOX.md)
- [Decisiones de arquitectura](docs/DECISIONS.md)
