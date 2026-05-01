import { Router } from 'express';
import { z } from 'zod';

export function buildShoppingRouters(ctx, getComputeSplits) {
  const { db, tx, auth, utils } = ctx;
  const { authRequired, householdScope } = auth;
  const { asyncHandler, validate, toCamel, errors } = utils;
  const { notFound, forbidden, badRequest } = errors;

  const lists = Router();
  lists.use(authRequired, householdScope);

  lists.get('/', asyncHandler(async (req, res) => {
    const rows = db.prepare(
      `SELECT l.*,
              (SELECT COUNT(*) FROM shopping_items WHERE list_id = l.id AND purchased = 0) AS pending_count,
              (SELECT COUNT(*) FROM shopping_items WHERE list_id = l.id) AS total_count
       FROM shopping_lists l WHERE l.household_id = ? ORDER BY l.created_at`,
    ).all(req.householdId);
    res.json({ lists: rows.map(toCamel) });
  }));

  const listSchema = z.object({
    name: z.string().min(1).max(60),
    icon: z.string().min(1).max(40).optional(),
  });

  lists.post('/', validate(listSchema), asyncHandler(async (req, res) => {
    const info = db.prepare('INSERT INTO shopping_lists (household_id, name, icon) VALUES (?, ?, ?)')
      .run(req.householdId, req.body.name, req.body.icon ?? 'shopping-cart');
    const row = db.prepare('SELECT * FROM shopping_lists WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ list: toCamel(row) });
  }));

  lists.patch('/:id', validate(listSchema.partial()), asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const list = db.prepare('SELECT * FROM shopping_lists WHERE id = ? AND household_id = ?').get(id, req.householdId);
    if (!list) throw notFound('list');
    const fields = []; const params = [];
    for (const [k, v] of Object.entries(req.body)) { fields.push(`${k} = ?`); params.push(v); }
    if (fields.length) {
      params.push(id);
      db.prepare(`UPDATE shopping_lists SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    }
    res.json({ ok: true });
  }));

  lists.delete('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const list = db.prepare('SELECT * FROM shopping_lists WHERE id = ? AND household_id = ?').get(id, req.householdId);
    if (!list) throw notFound('list');
    db.prepare('DELETE FROM shopping_lists WHERE id = ?').run(id);
    res.json({ ok: true });
  }));

  lists.get('/:id/items', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const list = db.prepare('SELECT id FROM shopping_lists WHERE id = ? AND household_id = ?').get(id, req.householdId);
    if (!list) throw notFound('list');
    const rows = db.prepare(
      'SELECT * FROM shopping_items WHERE list_id = ? ORDER BY purchased ASC, priority ASC, created_at ASC',
    ).all(id);
    res.json({ items: rows.map(toCamel) });
  }));

  const itemSchema = z.object({
    name: z.string().min(1).max(120),
    priority: z.coerce.number().int().min(1).max(3).optional(),
    quantity: z.string().max(40).nullable().optional(),
  });

  lists.post('/:id/items', validate(itemSchema), asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const list = db.prepare('SELECT id FROM shopping_lists WHERE id = ? AND household_id = ?').get(id, req.householdId);
    if (!list) throw notFound('list');
    const info = db.prepare(
      `INSERT INTO shopping_items (list_id, name, priority, quantity, created_by) VALUES (?, ?, ?, ?, ?)`,
    ).run(id, req.body.name, req.body.priority ?? 2, req.body.quantity ?? null, req.userId);
    const row = db.prepare('SELECT * FROM shopping_items WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ item: toCamel(row) });
  }));

  lists.delete('/:id/items/purchased', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const list = db.prepare('SELECT id FROM shopping_lists WHERE id = ? AND household_id = ?').get(id, req.householdId);
    if (!list) throw notFound('list');
    const result = db.prepare('DELETE FROM shopping_items WHERE list_id = ? AND purchased = 1').run(id);
    res.json({ removed: result.changes });
  }));

  // Items por id (router separado en /api/shopping-items)
  const items = Router();
  items.use(authRequired, householdScope);

  function loadItem(id, householdId) {
    const row = db.prepare(
      `SELECT i.*, l.household_id FROM shopping_items i
       JOIN shopping_lists l ON l.id = i.list_id WHERE i.id = ?`,
    ).get(id);
    if (!row) throw notFound('item');
    if (row.household_id !== householdId) throw forbidden('not_yours');
    return row;
  }

  items.patch('/:id', validate(itemSchema.partial()), asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    loadItem(id, req.householdId);
    const fields = []; const params = [];
    for (const [k, v] of Object.entries(req.body)) { fields.push(`${k} = ?`); params.push(v); }
    if (fields.length) {
      params.push(id);
      db.prepare(`UPDATE shopping_items SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    }
    res.json({ ok: true });
  }));

  items.patch('/:id/toggle', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const it = loadItem(id, req.householdId);
    const next = it.purchased ? 0 : 1;
    db.prepare(
      `UPDATE shopping_items SET purchased = ?, purchased_by = ?, purchased_at = ? WHERE id = ?`,
    ).run(next, next ? req.userId : null, next ? new Date().toISOString() : null, id);
    res.json({ ok: true, purchased: !!next });
  }));

  items.delete('/:id', asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    loadItem(id, req.householdId);
    db.prepare('DELETE FROM shopping_items WHERE id = ?').run(id);
    res.json({ ok: true });
  }));

  const buyAsExpenseSchema = z.object({
    amount: z.coerce.number().positive(),
    categoryId: z.coerce.number().int().nullable().optional(),
    paidBy: z.coerce.number().int(),
    splitType: z.enum(['50_50', 'percentage', 'custom', 'equal']).default('equal'),
    splitValue: z.unknown().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  });

  items.post('/:id/buy-as-expense', validate(buyAsExpenseSchema), asyncHandler(async (req, res) => {
    const computeSplits = getComputeSplits();
    if (!computeSplits) throw badRequest('expenses_module_not_loaded');
    const id = Number(req.params.id);
    const it = loadItem(id, req.householdId);
    if (it.purchased && it.linked_expense_id) throw badRequest('already_purchased');
    const allMembers = db
      .prepare('SELECT user_id FROM household_members WHERE household_id = ?')
      .all(req.householdId).map((r) => r.user_id);
    if (!allMembers.includes(req.body.paidBy)) throw badRequest('paid_by_not_member');

    const splits = computeSplits({
      amount: req.body.amount, splitType: req.body.splitType, splitValue: req.body.splitValue,
      paidBy: req.body.paidBy, memberIds: allMembers,
    });
    const date = req.body.date ?? new Date().toISOString().slice(0, 10);

    const expenseId = tx(() => {
      const info = db.prepare(
        `INSERT INTO expenses (household_id, amount, description, category_id, paid_by, split_type, split_value, date, payment_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      ).run(
        req.householdId, req.body.amount, it.name, req.body.categoryId ?? null,
        req.body.paidBy, req.body.splitType,
        req.body.splitValue ? JSON.stringify(req.body.splitValue) : null,
        date,
      );
      const eid = info.lastInsertRowid;
      const ins = db.prepare(
        `INSERT INTO expense_splits (expense_id, user_id, amount, paid) VALUES (?, ?, ?, ?)`,
      );
      for (const s of splits) ins.run(eid, s.userId, s.amount, s.userId === req.body.paidBy ? 1 : 0);
      db.prepare(
        `UPDATE shopping_items SET purchased = 1, purchased_by = ?, purchased_at = ?, price = ?, linked_expense_id = ? WHERE id = ?`,
      ).run(req.userId, new Date().toISOString(), req.body.amount, eid, id);
      return eid;
    })();

    res.status(201).json({ expenseId: Number(expenseId) });
  }));

  return { lists, items };
}
