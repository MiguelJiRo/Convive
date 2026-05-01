import { Router } from 'express';
import { z } from 'zod';

export function buildBudgetsRouter(ctx) {
  const { db, auth, utils } = ctx;
  const { authRequired, householdScope } = auth;
  const { asyncHandler, validate, toCamel, errors } = utils;
  const { notFound, conflict } = errors;

  const router = Router();
  router.use(authRequired, householdScope);

  const schema = z.object({
    categoryId: z.coerce.number().int().nullable().optional(),
    monthYear: z.string().regex(/^\d{4}-\d{2}$/),
    amount: z.coerce.number().positive(),
  });

  router.get('/', asyncHandler(async (req, res) => {
    const monthYear = req.query.monthYear;
    const where = ['b.household_id = ?']; const params = [req.householdId];
    if (monthYear) { where.push('b.month_year = ?'); params.push(monthYear); }
    const rows = db.prepare(
      `SELECT b.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
       FROM budgets b LEFT JOIN categories c ON c.id = b.category_id
       WHERE ${where.join(' AND ')} ORDER BY b.month_year DESC, c.name`,
    ).all(...params);
    res.json({ budgets: rows.map(toCamel) });
  }));

  router.post('/', validate(schema), asyncHandler(async (req, res) => {
    const { categoryId, monthYear, amount } = req.body;
    try {
      const info = db.prepare(
        `INSERT INTO budgets (household_id, category_id, month_year, amount) VALUES (?, ?, ?, ?)`,
      ).run(req.householdId, categoryId ?? null, monthYear, amount);
      const row = db.prepare('SELECT * FROM budgets WHERE id = ?').get(info.lastInsertRowid);
      res.status(201).json({ budget: toCamel(row) });
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) throw conflict('budget_already_exists');
      throw err;
    }
  }));

  router.patch('/:id', validate(z.object({ amount: z.coerce.number().positive() })), asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const b = db.prepare('SELECT id FROM budgets WHERE id = ? AND household_id = ?').get(id, req.householdId);
    if (!b) throw notFound('budget');
    db.prepare('UPDATE budgets SET amount = ? WHERE id = ?').run(req.body.amount, id);
    res.json({ ok: true });
  }));

  router.delete('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const b = db.prepare('SELECT id FROM budgets WHERE id = ? AND household_id = ?').get(id, req.householdId);
    if (!b) throw notFound('budget');
    db.prepare('DELETE FROM budgets WHERE id = ?').run(id);
    res.json({ ok: true });
  }));

  return router;
}
