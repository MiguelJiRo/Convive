# Plugin API (server)

Cada módulo expone un fichero `index.js` con la forma:

```js
export default {
  manifest: {
    id: 'expenses',
    name: 'Finanzas',
    version: '1.0.0',
    convive: '>=0.2.0',
    depends: [],
    description: 'Gastos compartidos, splits y liquidaciones',
    icon: 'wallet',
  },
  async register(ctx) {
    ctx.registerMigrations(new URL('./migrations/', import.meta.url).pathname);
    ctx.router.use('/expenses', expensesRouter);
    ctx.registerCron('5 3 * * *', runDueRecurringExpenses);
    ctx.on('expense.created', (payload) => { ... });
  },
};
```

## Contexto recibido (`ctx`)

| Campo                   | Tipo       | Descripción                                                        |
|-------------------------|------------|--------------------------------------------------------------------|
| `id`                    | string     | id del módulo                                                      |
| `db`                    | Database   | better-sqlite3 (acceso compartido)                                 |
| `tx(fn)`                | function   | helper de transacción                                              |
| `router`                | Router     | Express router montado en `/api/m/<id>` automáticamente            |
| `registerMigrations`    | (dir)      | aplica las `.sql` ordenadas como migraciones del módulo            |
| `registerCron`          | (spec, fn) | programa node-cron (se cancela al desactivar el módulo)            |
| `registerNotificationType` | (type, defaults) | declara tipos para preferencias                          |
| `emit` / `on`           | event bus  | comunicación entre módulos sin acoplamiento                        |
| `mountAs`               | string     | path final donde está montado el router (`/api/m/<id>` por defecto)|
| `mountAsLegacy`         | (paths)    | montar también en `/api/<path>` para compat con rutas históricas   |
| `notify`                | function   | ayuda para crear notificaciones                                    |
| `logger`                | object     | logger con prefijo del módulo                                      |
| `config`                | object     | config global (read-only)                                          |
| `auth`                  | object     | { authRequired, householdScope, requireRole }                      |
| `utils`                 | object     | { toCamel, toSnake, validate, asyncHandler, errors }               |

## Reglas

- El módulo **no puede** alterar tablas de otros módulos en sus migrations.
- Sus migraciones se prefijan internamente con `<module-id>:` en `schema_migrations`.
- Si un módulo declara `depends: ['expenses']` y expenses no está activo, el loader rechaza activarlo.
- Al **desactivar** un módulo: se desmontan rutas, se cancelan crons, se conservan los datos en BD (la próxima vez vuelve a estar disponible). Las migrations no se ejecutan en reverso por defecto.
- Eventos comunes en el bus: `expense.created`, `task.assigned`, `shopping.item.purchased`, `budget.exceeded`.
