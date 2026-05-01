# Liquidaciones — módulo de Convive

Liquidaciones manuales entre miembros del hogar con cálculo de balances y
**sugerencia óptima** (algoritmo greedy minimizando número de pagos).

## Instalación

```
convive/module-settlements
```

## Endpoints

| Método | Ruta |
|---|---|
| GET | `/settlements` |
| POST | `/settlements` |
| DELETE | `/settlements/:id` |
| GET | `/settlements/suggest` |

## Tabla que crea

- `settlements`

## Exporta

- `ctx.exports.balanceService.computeBalance(householdId)`
- `ctx.exports.balanceService.suggestSettlements(householdId)`

(Usados por el módulo `analytics`.)

## Depende de

- `expenses`

## Licencia

MIT
