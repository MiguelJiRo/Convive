import { Router } from 'express';
import { z } from 'zod';

export function buildSettlementsRouter(ctx, balanceService) {
  const { db, auth, utils } = ctx;
  const { authRequired, householdScope } = auth;
  const { asyncHandler, validate, toCamel, errors } = utils;
  const { badRequest, notFound } = errors;

  const router = Router();
  router.use(authRequired, householdScope);

  router.get('/', asyncHandler(async (req, res) => {
    const rows = db.prepare(
      `SELECT s.*, fu.display_name AS from_name, tu.display_name AS to_name
       FROM settlements s
       JOIN users fu ON fu.id = s.from_user
       JOIN users tu ON tu.id = s.to_user
       WHERE s.household_id = ?
       ORDER BY s.date DESC, s.id DESC`,
    ).all(req.householdId);
    res.json({ settlements: rows.map(toCamel) });
  }));

  const schema = z.object({
    fromUser: z.coerce.number().int(),
    toUser: z.coerce.number().int(),
    amount: z.coerce.number().positive(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    note: z.string().max(200).optional(),
  });

  router.post('/', validate(schema), asyncHandler(async (req, res) => {
    const { fromUser, toUser, amount, date, note } = req.body;
    if (fromUser === toUser) throw badRequest('cant_pay_self');
    const info = db.prepare(
      `INSERT INTO settlements (household_id, from_user, to_user, amount, date, note)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(req.householdId, fromUser, toUser, amount, date, note ?? null);
    const row = db.prepare('SELECT * FROM settlements WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ settlement: toCamel(row) });
  }));

  router.delete('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const s = db.prepare('SELECT * FROM settlements WHERE id = ? AND household_id = ?').get(id, req.householdId);
    if (!s) throw notFound('settlement');
    db.prepare('DELETE FROM settlements WHERE id = ?').run(id);
    res.json({ ok: true });
  }));

  router.get('/suggest', asyncHandler(async (req, res) => {
    res.json({ suggestions: balanceService.suggestSettlements(req.householdId) });
  }));

  return router;
}
