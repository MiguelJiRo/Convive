# Gastos recurrentes — módulo de Convive

Genera gastos automáticamente según una frecuencia (diaria, semanal,
mensual, anual). Incluye un cron interno que se ejecuta cada noche a las
03:05 y un endpoint manual `POST /run-due` (solo owner).

## Instalación

```
convive/module-recurring-expenses
```

## Endpoints

| Método | Ruta |
|---|---|
| GET | `/recurring-expenses` |
| POST | `/recurring-expenses` |
| PATCH | `/recurring-expenses/:id` |
| DELETE | `/recurring-expenses/:id` |
| POST | `/recurring-expenses/run-due` (owner) |

## Tabla

- `recurring_expenses`

## Depende de

- `expenses` (usa `ctx.useModule('expenses').computeSplits`)

## Licencia

MIT
