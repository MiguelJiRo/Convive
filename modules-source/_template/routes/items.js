import { Router } from 'express';
import { z } from 'zod';

export function buildRouter(ctx) {
  const { db, auth, utils } = ctx;
  const { authRequired, householdScope } = auth;
  const { asyncHandler, validate, toCamel, errors } = utils;

  const router = Router();
  router.use(authRequired, householdScope);

  router.get('/', asyncHandler(async (req, res) => {
    const rows = db
      .prepare('SELECT * FROM my_module_items WHERE household_id = ? ORDER BY id DESC')
      .all(req.householdId);
    res.json({ items: rows.map(toCamel) });
  }));

  const createSchema = z.object({ title: z.string().min(1).max(120) });

  router.post('/', validate(createSchema), asyncHandler(async (req, res) => {
    const info = db
      .prepare('INSERT INTO my_module_items (household_id, title) VALUES (?, ?)')
      .run(req.householdId, req.body.title);
    const row = db.prepare('SELECT * FROM my_module_items WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ item: toCamel(row) });
  }));

  router.delete('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const r = db
      .prepare('DELETE FROM my_module_items WHERE id = ? AND household_id = ?')
      .run(id, req.householdId);
    if (r.changes === 0) throw errors.notFound('item');
    res.json({ ok: true });
  }));

  return router;
}
