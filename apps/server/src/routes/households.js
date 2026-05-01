import { Router } from 'express';
import { z } from 'zod';
import { customAlphabet } from 'nanoid';
import { db, tx } from '../db/index.js';
import { authRequired } from '../middleware/auth.js';
import { validate } from '../utils/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';
import { toCamel } from '../utils/mappers.js';

export const householdsRouter = Router();
householdsRouter.use(authRequired);

const inviteCode = customAlphabet('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 8);

householdsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = db
      .prepare(
        `SELECT h.id, h.name, h.invite_code, h.created_at, hm.role
         FROM households h
         JOIN household_members hm ON hm.household_id = h.id
         WHERE hm.user_id = ?
         ORDER BY h.created_at ASC`,
      )
      .all(req.userId);
    res.json({ households: rows.map(toCamel) });
  }),
);

const createSchema = z.object({ name: z.string().min(1).max(60) });

householdsRouter.post(
  '/',
  validate(createSchema),
  asyncHandler(async (req, res) => {
    const code = inviteCode();
    const id = tx(() => {
      const info = db
        .prepare('INSERT INTO households (name, invite_code, created_by) VALUES (?, ?, ?)')
        .run(req.body.name, code, req.userId);
      const householdId = info.lastInsertRowid;
      db.prepare(
        'INSERT INTO household_members (household_id, user_id, role) VALUES (?, ?, ?)',
      ).run(householdId, req.userId, 'owner');
      return householdId;
    })();
    const row = db.prepare('SELECT id, name, invite_code, created_at FROM households WHERE id = ?').get(id);
    res.status(201).json({ household: { ...toCamel(row), role: 'owner' } });
  }),
);

const joinSchema = z.object({ inviteCode: z.string().min(4).max(20) });

householdsRouter.post(
  '/join',
  validate(joinSchema),
  asyncHandler(async (req, res) => {
    const h = db
      .prepare('SELECT id, name, invite_code, created_at FROM households WHERE invite_code = ?')
      .get(req.body.inviteCode);
    if (!h) throw notFound('household');
    const exists = db
      .prepare('SELECT id FROM household_members WHERE household_id = ? AND user_id = ?')
      .get(h.id, req.userId);
    if (exists) throw badRequest('already_member');
    db.prepare(
      'INSERT INTO household_members (household_id, user_id, role) VALUES (?, ?, ?)',
    ).run(h.id, req.userId, 'member');
    res.status(201).json({ household: { ...toCamel(h), role: 'member' } });
  }),
);

function ownerCheck(householdId, userId) {
  const row = db
    .prepare('SELECT role FROM household_members WHERE household_id = ? AND user_id = ?')
    .get(householdId, userId);
  if (!row) throw notFound('household');
  return row.role;
}

householdsRouter.get(
  '/:id/members',
  asyncHandler(async (req, res) => {
    const householdId = Number(req.params.id);
    ownerCheck(householdId, req.userId);
    const members = db
      .prepare(
        `SELECT u.id, u.username, u.display_name, u.avatar_color, hm.role, hm.joined_at
         FROM household_members hm
         JOIN users u ON u.id = hm.user_id
         WHERE hm.household_id = ?
         ORDER BY hm.joined_at ASC`,
      )
      .all(householdId);
    res.json({ members: members.map(toCamel) });
  }),
);

householdsRouter.post(
  '/:id/invite',
  asyncHandler(async (req, res) => {
    const householdId = Number(req.params.id);
    const role = ownerCheck(householdId, req.userId);
    if (role !== 'owner') throw forbidden('owner_only');
    const code = inviteCode();
    db.prepare('UPDATE households SET invite_code = ? WHERE id = ?').run(code, householdId);
    res.json({ inviteCode: code });
  }),
);

const roleSchema = z.object({ role: z.enum(['owner', 'member', 'guest']) });

householdsRouter.patch(
  '/:id/members/:userId',
  validate(roleSchema),
  asyncHandler(async (req, res) => {
    const householdId = Number(req.params.id);
    const targetId = Number(req.params.userId);
    const role = ownerCheck(householdId, req.userId);
    if (role !== 'owner') throw forbidden('owner_only');
    db.prepare(
      'UPDATE household_members SET role = ? WHERE household_id = ? AND user_id = ?',
    ).run(req.body.role, householdId, targetId);
    res.json({ ok: true });
  }),
);

householdsRouter.delete(
  '/:id/members/:userId',
  asyncHandler(async (req, res) => {
    const householdId = Number(req.params.id);
    const targetId = Number(req.params.userId);
    const role = ownerCheck(householdId, req.userId);
    if (role !== 'owner' && req.userId !== targetId) throw forbidden('owner_only');
    db.prepare(
      'DELETE FROM household_members WHERE household_id = ? AND user_id = ?',
    ).run(householdId, targetId);
    res.json({ ok: true });
  }),
);

const renameSchema = z.object({ name: z.string().min(1).max(60) });

householdsRouter.patch(
  '/:id',
  validate(renameSchema),
  asyncHandler(async (req, res) => {
    const householdId = Number(req.params.id);
    const role = ownerCheck(householdId, req.userId);
    if (role !== 'owner') throw forbidden('owner_only');
    db.prepare('UPDATE households SET name = ? WHERE id = ?').run(req.body.name, householdId);
    res.json({ ok: true });
  }),
);
