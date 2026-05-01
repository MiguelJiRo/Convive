# Presupuestos — módulo de Convive

Presupuestos por categoría (o globales) por mes con avance porcentual.

## Instalación

```
convive/module-budgets
```

## Endpoints

| Método | Ruta |
|---|---|
| GET | `/budgets?monthYear=YYYY-MM` |
| POST | `/budgets` |
| PATCH | `/budgets/:id` |
| DELETE | `/budgets/:id` |

El módulo `analytics`, si está instalado, expone `/analytics/budget-status`
que devuelve gastado y porcentaje por presupuesto.

## Tabla

- `budgets` con `UNIQUE(household_id, category_id, month_year)`

## Depende de

- `expenses`

## Licencia

MIT
