import { Router } from 'express';
import { z } from 'zod';

export function buildRecurringExpensesRouter(ctx, runDueRecurringExpenses) {
  const { db, auth, utils } = ctx;
  const { authRequired, householdScope } = auth;
  const { asyncHandler, validate, toCamel, errors } = utils;
  const { notFound, forbidden } = errors;

  const router = Router();
  router.use(authRequired, householdScope);

  const schema = z.object({
    amount: z.coerce.number().positive(),
    description: z.string().min(1).max(200),
    categoryId: z.coerce.number().int().nullable().optional(),
    paidBy: z.coerce.number().int(),
    splitType: z.enum(['50_50', 'percentage', 'custom', 'equal']),
    splitValue: z.unknown().optional(),
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
    dayOfPeriod: z.coerce.number().int().nullable().optional(),
    nextRun: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    active: z.coerce.boolean().optional(),
  });

  router.get('/', asyncHandler(async (req, res) => {
    const rows = db.prepare(
      `SELECT r.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
              u.display_name AS paid_by_name
       FROM recurring_expenses r
       LEFT JOIN categories c ON c.id = r.category_id
       LEFT JOIN users u ON u.id = r.paid_by
       WHERE r.household_id = ? ORDER BY r.next_run ASC`,
    ).all(req.householdId);
    res.json({ recurring: rows.map(toCamel) });
  }));

  router.post('/', validate(schema), asyncHandler(async (req, res) => {
    const d = req.body;
    const info = db.prepare(
      `INSERT INTO recurring_expenses
        (household_id, amount, description, category_id, paid_by, split_type, split_value,
         frequency, day_of_period, next_run, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      req.householdId, d.amount, d.description, d.categoryId ?? null, d.paidBy,
      d.splitType, d.splitValue ? JSON.stringify(d.splitValue) : null,
      d.frequency, d.dayOfPeriod ?? null, d.nextRun, d.active === false ? 0 : 1,
    );
    const row = db.prepare('SELECT * FROM recurring_expenses WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ recurring: toCamel(row) });
  }));

  router.patch('/:id', validate(schema.partial()), asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const r = db.prepare('SELECT * FROM recurring_expenses WHERE id = ? AND household_id = ?').get(id, req.householdId);
    if (!r) throw notFound('recurring');
    const map = {
      amount: 'amount', description: 'description', categoryId: 'category_id',
      paidBy: 'paid_by', splitType: 'split_type', frequency: 'frequency',
      dayOfPeriod: 'day_of_period', nextRun: 'next_run',
    };
    const fields = []; const params = [];
    for (const [k, col] of Object.entries(map)) {
      if (req.body[k] !== undefined) { fields.push(`${col} = ?`); params.push(req.body[k]); }
    }
    if (req.body.splitValue !== undefined) {
      fields.push('split_value = ?');
      params.push(req.body.splitValue ? JSON.stringify(req.body.splitValue) : null);
    }
    if (req.body.active !== undefined) {
      fields.push('active = ?'); params.push(req.body.active ? 1 : 0);
    }
    if (fields.length) {
      params.push(id);
      db.prepare(`UPDATE recurring_expenses SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    }
    res.json({ ok: true });
  }));

  router.delete('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const r = db.prepare('SELECT id FROM recurring_expenses WHERE id = ? AND household_id = ?').get(id, req.householdId);
    if (!r) throw notFound('recurring');
    db.prepare('DELETE FROM recurring_expenses WHERE id = ?').run(id);
    res.json({ ok: true });
  }));

  router.post('/run-due', asyncHandler(async (req, res) => {
    if (req.role !== 'owner') throw forbidden('owner_only');
    const generated = runDueRecurringExpenses();
    res.json({ generated });
  }));

  return router;
}
