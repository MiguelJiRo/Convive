import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { authRequired, householdScope } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validate } from '../utils/validate.js';
import { toCamel } from '../utils/mappers.js';
import { notFound, forbidden, badRequest } from '../utils/errors.js';
import { runDueRecurringTasks } from '../services/cron.js';

export const recurringTasksRouter = Router();
recurringTasksRouter.use(authRequired, householdScope);

const schema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(2000).optional(),
  priority: z.coerce.number().int().min(1).max(3).optional(),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  rotationUsers: z.array(z.coerce.number().int()).optional(),
  rotationIndex: z.coerce.number().int().min(0).optional(),
  nextRun: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  active: z.coerce.boolean().optional(),
});

recurringTasksRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = db
      .prepare('SELECT * FROM recurring_tasks WHERE household_id = ? ORDER BY next_run ASC')
      .all(req.householdId);
    const memberMap = new Map(
      db
        .prepare(
          `SELECT u.id, u.display_name, u.avatar_color
           FROM users u JOIN household_members hm ON hm.user_id = u.id
           WHERE hm.household_id = ?`,
        )
        .all(req.householdId)
        .map((m) => [m.id, { id: m.id, displayName: m.display_name, avatarColor: m.avatar_color }]),
    );
    res.json({
      recurring: rows.map((r) => {
        const rotationUsers = r.rotation_users ? JSON.parse(r.rotation_users) : [];
        return {
          ...toCamel(r),
          rotationUsers,
          rotationMembers: rotationUsers.map((id) => memberMap.get(id)).filter(Boolean),
          nextAssignee: rotationUsers.length
            ? memberMap.get(rotationUsers[r.rotation_index % rotationUsers.length]) ?? null
            : null,
        };
      }),
    });
  }),
);

recurringTasksRouter.post(
  '/',
  validate(schema),
  asyncHandler(async (req, res) => {
    const d = req.body;
    if (d.rotationUsers && d.rotationUsers.length) {
      const valid = db
        .prepare('SELECT user_id FROM household_members WHERE household_id = ?')
        .all(req.householdId)
        .map((m) => m.user_id);
      for (const uid of d.rotationUsers) if (!valid.includes(uid)) throw badRequest('rotation_user_not_member');
    }
    const info = db
      .prepare(
        `INSERT INTO recurring_tasks
          (household_id, title, description, priority, frequency, rotation_users, rotation_index, next_run, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        req.householdId,
        d.title,
        d.description ?? null,
        d.priority ?? 2,
        d.frequency,
        d.rotationUsers ? JSON.stringify(d.rotationUsers) : null,
        d.rotationIndex ?? 0,
        d.nextRun,
        d.active === false ? 0 : 1,
      );
    const row = db.prepare('SELECT * FROM recurring_tasks WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ recurring: toCamel(row) });
  }),
);

recurringTasksRouter.patch(
  '/:id',
  validate(schema.partial()),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const r = db.prepare('SELECT id FROM recurring_tasks WHERE id = ? AND household_id = ?').get(id, req.householdId);
    if (!r) throw notFound('recurring');
    const map = {
      title: 'title',
      description: 'description',
      priority: 'priority',
      frequency: 'frequency',
      rotationIndex: 'rotation_index',
      nextRun: 'next_run',
    };
    const fields = [];
    const params = [];
    for (const [k, col] of Object.entries(map)) {
      if (req.body[k] !== undefined) {
        fields.push(`${col} = ?`);
        params.push(req.body[k]);
      }
    }
    if (req.body.rotationUsers !== undefined) {
      fields.push('rotation_users = ?');
      params.push(req.body.rotationUsers ? JSON.stringify(req.body.rotationUsers) : null);
    }
    if (req.body.active !== undefined) {
      fields.push('active = ?');
      params.push(req.body.active ? 1 : 0);
    }
    if (fields.length) {
      params.push(id);
      db.prepare(`UPDATE recurring_tasks SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    }
    res.json({ ok: true });
  }),
);

recurringTasksRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const r = db.prepare('SELECT id FROM recurring_tasks WHERE id = ? AND household_id = ?').get(id, req.householdId);
    if (!r) throw notFound('recurring');
    db.prepare('DELETE FROM recurring_tasks WHERE id = ?').run(id);
    res.json({ ok: true });
  }),
);

recurringTasksRouter.post(
  '/run-due',
  asyncHandler(async (req, res) => {
    if (req.role !== 'owner') throw forbidden('owner_only');
    const generated = runDueRecurringTasks();
    res.json({ generated });
  }),
);
