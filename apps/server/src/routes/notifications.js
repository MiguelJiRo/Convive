import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { authRequired } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validate } from '../utils/validate.js';
import { toCamel } from '../utils/mappers.js';
import { notFound } from '../utils/errors.js';

export const notificationsRouter = Router();
notificationsRouter.use(authRequired);

notificationsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const limit = Math.min(Number(req.query.limit ?? 50), 200);
    const rows = db
      .prepare(
        `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
      )
      .all(req.userId, limit);
    res.json({ notifications: rows.map(toCamel) });
  }),
);

notificationsRouter.get(
  '/unread-count',
  asyncHandler(async (req, res) => {
    const r = db
      .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(req.userId);
    res.json({ count: r.count });
  }),
);

notificationsRouter.post(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const n = db.prepare('SELECT id FROM notifications WHERE id = ? AND user_id = ?').get(id, req.userId);
    if (!n) throw notFound('notification');
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
    res.json({ ok: true });
  }),
);

notificationsRouter.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.userId);
    res.json({ ok: true });
  }),
);

notificationsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM notifications WHERE id = ? AND user_id = ?').run(id, req.userId);
    res.json({ ok: true });
  }),
);

notificationsRouter.get(
  '/prefs',
  asyncHandler(async (req, res) => {
    const rows = db.prepare('SELECT * FROM notification_prefs WHERE user_id = ?').all(req.userId);
    res.json({ prefs: rows.map(toCamel) });
  }),
);

// Las preferencias del núcleo solo gestionan in_app. Cada módulo de canal
// (telegram, web-push, etc.) lleva su propio toggle por tipo en `channels`
// (JSON) o en sus propias tablas.
const prefsSchema = z.object({
  type: z.string().min(1).max(60),
  inApp: z.coerce.boolean().optional(),
  channels: z.record(z.boolean()).optional(),
});

notificationsRouter.patch(
  '/prefs',
  validate(prefsSchema),
  asyncHandler(async (req, res) => {
    const { type, inApp, channels } = req.body;
    const existing = db
      .prepare('SELECT id, channels FROM notification_prefs WHERE user_id = ? AND type = ?')
      .get(req.userId, type);
    if (existing) {
      const fields = [];
      const params = [];
      if (inApp !== undefined) {
        fields.push('in_app = ?');
        params.push(inApp ? 1 : 0);
      }
      if (channels !== undefined) {
        const merged = { ...JSON.parse(existing.channels || '{}'), ...channels };
        fields.push('channels = ?');
        params.push(JSON.stringify(merged));
      }
      if (fields.length) {
        params.push(existing.id);
        db.prepare(`UPDATE notification_prefs SET ${fields.join(', ')} WHERE id = ?`).run(...params);
      }
    } else {
      db.prepare(
        `INSERT INTO notification_prefs (user_id, type, in_app, channels) VALUES (?, ?, ?, ?)`,
      ).run(req.userId, type, inApp ?? true ? 1 : 0, JSON.stringify(channels ?? {}));
    }
    res.json({ ok: true });
  }),
);
