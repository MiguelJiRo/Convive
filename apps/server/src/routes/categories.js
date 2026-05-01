import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { authRequired, householdScope } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validate } from '../utils/validate.js';
import { toCamel } from '../utils/mappers.js';
import { notFound, forbidden } from '../utils/errors.js';

export const categoriesRouter = Router();
categoriesRouter.use(authRequired, householdScope);

categoriesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const kind = req.query.kind;
    const sql = kind
      ? `SELECT * FROM categories WHERE (household_id IS NULL OR household_id = ?) AND kind = ? ORDER BY name`
      : `SELECT * FROM categories WHERE (household_id IS NULL OR household_id = ?) ORDER BY kind, name`;
    const rows = kind
      ? db.prepare(sql).all(req.householdId, kind)
      : db.prepare(sql).all(req.householdId);
    res.json({ categories: rows.map(toCamel) });
  }),
);

const upsertSchema = z.object({
  name: z.string().min(1).max(40),
  icon: z.string().min(1).max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  kind: z.enum(['expense', 'shopping', 'task']),
});

categoriesRouter.post(
  '/',
  validate(upsertSchema),
  asyncHandler(async (req, res) => {
    const { name, icon, color, kind } = req.body;
    const info = db
      .prepare(
        `INSERT INTO categories (household_id, name, icon, color, kind) VALUES (?, ?, ?, ?, ?)`,
      )
      .run(req.householdId, name, icon, color, kind);
    const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ category: toCamel(row) });
  }),
);

categoriesRouter.patch(
  '/:id',
  validate(upsertSchema.partial()),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    if (!cat) throw notFound('category');
    if (cat.household_id !== req.householdId) throw forbidden('not_yours');
    const fields = [];
    const params = [];
    for (const [k, v] of Object.entries(req.body)) {
      fields.push(`${k} = ?`);
      params.push(v);
    }
    if (fields.length) {
      params.push(id);
      db.prepare(`UPDATE categories SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    }
    const updated = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    res.json({ category: toCamel(updated) });
  }),
);

categoriesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    if (!cat) throw notFound('category');
    if (cat.household_id !== req.householdId) throw forbidden('not_yours');
    db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    res.json({ ok: true });
  }),
);
