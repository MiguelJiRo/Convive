import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { authRequired, householdScope } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validate } from '../utils/validate.js';
import { toCamel } from '../utils/mappers.js';
import { notFound, forbidden, badRequest } from '../utils/errors.js';
import { notify, notifyHousehold } from '../services/notifications.js';

export const tasksRouter = Router();
tasksRouter.use(authRequired, householdScope);

const monthYearRe = /^\d{4}-\d{2}$/;

const taskCreateSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(2000).optional(),
  priority: z.coerce.number().int().min(1).max(3).optional(),
  status: z.enum(['new', 'in_progress', 'done', 'closed']).optional(),
  monthYear: z.string().regex(monthYearRe),
  assignedTo: z.coerce.number().int().nullable().optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

const taskPatchSchema = taskCreateSchema.partial();

function getTask(id, householdId) {
  const row = db.prepare('SELECT * FROM tasks WHERE id = ? AND household_id = ?').get(id, householdId);
  if (!row) throw notFound('task');
  return row;
}

tasksRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { monthYear, status, assignedTo } = req.query;
    const where = ['household_id = ?'];
    const params = [req.householdId];
    if (monthYear) {
      where.push('month_year = ?');
      params.push(monthYear);
    }
    if (status) {
      where.push('status = ?');
      params.push(status);
    }
    if (assignedTo !== undefined) {
      if (assignedTo === 'null' || assignedTo === '') {
        where.push('assigned_to IS NULL');
      } else {
        where.push('assigned_to = ?');
        params.push(Number(assignedTo));
      }
    }
    const rows = db
      .prepare(
        `SELECT t.*, u.display_name AS assigned_name, u.avatar_color AS assigned_color
         FROM tasks t LEFT JOIN users u ON u.id = t.assigned_to
         WHERE ${where.join(' AND ')}
         ORDER BY t.priority ASC, t.created_at ASC`,
      )
      .all(...params);
    res.json({ tasks: rows.map(toCamel) });
  }),
);

tasksRouter.get(
  '/months',
  asyncHandler(async (req, res) => {
    const rows = db
      .prepare(
        `SELECT month_year, COUNT(*) AS count FROM tasks WHERE household_id = ?
         GROUP BY month_year ORDER BY month_year DESC`,
      )
      .all(req.householdId);
    res.json({ months: rows.map(toCamel) });
  }),
);

tasksRouter.post(
  '/',
  validate(taskCreateSchema),
  asyncHandler(async (req, res) => {
    const d = req.body;
    const info = db
      .prepare(
        `INSERT INTO tasks (household_id, title, description, priority, status, month_year, created_by, assigned_to, due_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        req.householdId,
        d.title,
        d.description ?? null,
        d.priority ?? 2,
        d.status ?? 'new',
        d.monthYear,
        req.userId,
        d.assignedTo ?? null,
        d.dueDate ?? null,
      );
    const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(info.lastInsertRowid);
    if (d.assignedTo) {
      notify({
        userId: d.assignedTo,
        householdId: req.householdId,
        type: 'task_assigned',
        message: `Te han asignado: ${d.title}`,
        refTable: 'tasks',
        refId: task.id,
      });
    }
    res.status(201).json({ task: toCamel(task) });
  }),
);

tasksRouter.patch(
  '/:id',
  validate(taskPatchSchema),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    getTask(id, req.householdId);
    const map = {
      title: 'title',
      description: 'description',
      priority: 'priority',
      status: 'status',
      monthYear: 'month_year',
      assignedTo: 'assigned_to',
      dueDate: 'due_date',
    };
    const fields = [];
    const params = [];
    for (const [k, col] of Object.entries(map)) {
      if (req.body[k] !== undefined) {
        fields.push(`${col} = ?`);
        params.push(req.body[k]);
      }
    }
    if (!fields.length) throw badRequest('empty_update');
    fields.push(`updated_at = CURRENT_TIMESTAMP`);
    params.push(id);
    db.prepare(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    res.json({ task: toCamel(db.prepare('SELECT * FROM tasks WHERE id = ?').get(id)) });
  }),
);

tasksRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const t = getTask(id, req.householdId);
    if (t.created_by !== req.userId && req.role !== 'owner') throw forbidden('only_creator');
    db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
    res.json({ ok: true });
  }),
);

const assignSchema = z.object({ userId: z.coerce.number().int() });

tasksRouter.patch(
  '/:id/assign',
  validate(assignSchema),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const t = getTask(id, req.householdId);
    db.prepare('UPDATE tasks SET assigned_to = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(req.body.userId, id);
    if (req.body.userId !== req.userId) {
      notify({
        userId: req.body.userId,
        householdId: req.householdId,
        type: 'task_assigned',
        message: `Te han asignado: ${t.title}`,
        refTable: 'tasks',
        refId: id,
      });
    }
    res.json({ ok: true });
  }),
);

tasksRouter.patch(
  '/:id/unassign',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    getTask(id, req.householdId);
    db.prepare('UPDATE tasks SET assigned_to = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
    res.json({ ok: true });
  }),
);

tasksRouter.patch(
  '/:id/complete',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    getTask(id, req.householdId);
    db.prepare("UPDATE tasks SET status = 'done', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);
    res.json({ ok: true });
  }),
);

tasksRouter.patch(
  '/:id/reopen',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    getTask(id, req.householdId);
    db.prepare(
      "UPDATE tasks SET status = 'in_progress', reopened = 1, close_comment = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    ).run(id);
    res.json({ ok: true });
  }),
);

tasksRouter.patch(
  '/:id/close',
  validate(z.object({ comment: z.string().max(500).optional() })),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    getTask(id, req.householdId);
    db.prepare(
      "UPDATE tasks SET status = 'closed', close_comment = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    ).run(req.body.comment ?? null, id);
    res.json({ ok: true });
  }),
);

const rolloverSchema = z.object({
  fromMonth: z.string().regex(monthYearRe),
  toMonth: z.string().regex(monthYearRe),
});

tasksRouter.post(
  '/rollover',
  validate(rolloverSchema),
  asyncHandler(async (req, res) => {
    const { fromMonth, toMonth } = req.body;
    const result = db
      .prepare(
        `UPDATE tasks SET month_year = ?, updated_at = CURRENT_TIMESTAMP
         WHERE household_id = ? AND month_year = ? AND status IN ('new','in_progress')`,
      )
      .run(toMonth, req.householdId, fromMonth);
    res.json({ moved: result.changes });
  }),
);

// Subtasks
tasksRouter.get(
  '/:id/subtasks',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    getTask(id, req.householdId);
    const rows = db
      .prepare('SELECT * FROM task_subtasks WHERE task_id = ? ORDER BY order_index')
      .all(id);
    res.json({ subtasks: rows.map(toCamel) });
  }),
);

tasksRouter.post(
  '/:id/subtasks',
  validate(z.object({ title: z.string().min(1).max(120) })),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    getTask(id, req.householdId);
    const max = db
      .prepare('SELECT COALESCE(MAX(order_index), 0) AS m FROM task_subtasks WHERE task_id = ?')
      .get(id);
    const info = db
      .prepare('INSERT INTO task_subtasks (task_id, title, order_index) VALUES (?, ?, ?)')
      .run(id, req.body.title, (max.m ?? 0) + 1);
    const row = db.prepare('SELECT * FROM task_subtasks WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ subtask: toCamel(row) });
  }),
);

export const subtasksRouter = Router();
subtasksRouter.use(authRequired, householdScope);

subtasksRouter.patch(
  '/:id',
  validate(z.object({ title: z.string().min(1).max(120).optional(), done: z.coerce.boolean().optional() })),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const sub = db
      .prepare(
        `SELECT s.*, t.household_id FROM task_subtasks s JOIN tasks t ON t.id = s.task_id WHERE s.id = ?`,
      )
      .get(id);
    if (!sub) throw notFound('subtask');
    if (sub.household_id !== req.householdId) throw forbidden('not_yours');
    const fields = [];
    const params = [];
    if (req.body.title !== undefined) {
      fields.push('title = ?');
      params.push(req.body.title);
    }
    if (req.body.done !== undefined) {
      fields.push('done = ?');
      params.push(req.body.done ? 1 : 0);
    }
    if (fields.length) {
      params.push(id);
      db.prepare(`UPDATE task_subtasks SET ${fields.join(', ')} WHERE id = ?`).run(...params);
    }
    res.json({ ok: true });
  }),
);

subtasksRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const sub = db
      .prepare(
        `SELECT s.*, t.household_id FROM task_subtasks s JOIN tasks t ON t.id = s.task_id WHERE s.id = ?`,
      )
      .get(id);
    if (!sub) throw notFound('subtask');
    if (sub.household_id !== req.householdId) throw forbidden('not_yours');
    db.prepare('DELETE FROM task_subtasks WHERE id = ?').run(id);
    res.json({ ok: true });
  }),
);
