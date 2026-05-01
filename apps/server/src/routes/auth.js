import { Router } from 'express';
import bcrypt from 'bcrypt';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { db } from '../db/index.js';
import { authRequired } from '../middleware/auth.js';
import { validate } from '../utils/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest, unauthorized, conflict } from '../utils/errors.js';
import { toCamel } from '../utils/mappers.js';
import {
  signAccessToken,
  issueRefreshToken,
  consumeRefreshToken,
  revokeAllTokensForUser,
} from '../services/tokens.js';
import { isProd } from '../config.js';

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'too_many_attempts' },
});

const registerSchema = z.object({
  username: z.string().min(3).max(40).regex(/^[a-z0-9_.-]+$/i),
  password: z.string().min(8).max(120),
  displayName: z.string().min(1).max(60),
  avatarColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

const COOKIE_NAME = 'convive_rt';
const cookieOpts = {
  httpOnly: true,
  sameSite: 'lax',
  secure: isProd,
  path: '/api/auth',
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

authRouter.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { username, password, displayName, avatarColor } = req.body;
    const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (exists) throw conflict('username_taken');
    const hash = await bcrypt.hash(password, 12);
    const info = db
      .prepare(
        `INSERT INTO users (username, password_hash, display_name, avatar_color)
         VALUES (?, ?, ?, ?)`,
      )
      .run(username, hash, displayName, avatarColor ?? '#6366f1');
    const userId = info.lastInsertRowid;
    const accessToken = signAccessToken(userId);
    const { raw } = issueRefreshToken(userId);
    res.cookie(COOKIE_NAME, raw, cookieOpts);
    const user = db
      .prepare(
        'SELECT id, username, display_name, avatar_color FROM users WHERE id = ?',
      )
      .get(userId);
    res.status(201).json({ accessToken, user: toCamel(user) });
  }),
);

authRouter.post(
  '/login',
  loginLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    const row = db
      .prepare(
        'SELECT id, username, password_hash, display_name, avatar_color FROM users WHERE username = ?',
      )
      .get(username);
    if (!row) throw unauthorized('invalid_credentials');
    const ok = await bcrypt.compare(password, row.password_hash);
    if (!ok) throw unauthorized('invalid_credentials');
    const accessToken = signAccessToken(row.id);
    const { raw } = issueRefreshToken(row.id);
    res.cookie(COOKIE_NAME, raw, cookieOpts);
    const { password_hash: _ph, ...user } = row;
    res.json({ accessToken, user: toCamel(user) });
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const raw = req.cookies?.[COOKIE_NAME];
    if (!raw) throw unauthorized('no_refresh');
    const result = consumeRefreshToken(raw);
    if (!result) throw unauthorized('invalid_refresh');
    const accessToken = signAccessToken(result.userId);
    const fresh = issueRefreshToken(result.userId);
    res.cookie(COOKIE_NAME, fresh.raw, cookieOpts);
    res.json({ accessToken });
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const raw = req.cookies?.[COOKIE_NAME];
    if (raw) consumeRefreshToken(raw);
    res.clearCookie(COOKIE_NAME, { ...cookieOpts, maxAge: 0 });
    res.json({ ok: true });
  }),
);

authRouter.get(
  '/me',
  authRequired,
  asyncHandler(async (req, res) => {
    const user = db
      .prepare(
        'SELECT id, username, display_name, avatar_color FROM users WHERE id = ?',
      )
      .get(req.userId);
    if (!user) throw unauthorized('user_not_found');
    res.json({ user: toCamel(user) });
  }),
);

const updateProfileSchema = z
  .object({
    displayName: z.string().min(1).max(60).optional(),
    avatarColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .optional(),
    password: z.string().min(8).max(120).optional(),
    currentPassword: z.string().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'empty' });

authRouter.patch(
  '/me',
  authRequired,
  validate(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const { displayName, avatarColor, password, currentPassword } = req.body;
    if (password) {
      if (!currentPassword) throw badRequest('current_password_required');
      const u = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.userId);
      const ok = await bcrypt.compare(currentPassword, u.password_hash);
      if (!ok) throw unauthorized('invalid_current_password');
      const hash = await bcrypt.hash(password, 12);
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, req.userId);
      revokeAllTokensForUser(req.userId);
    }
    const updates = [];
    const params = [];
    if (displayName !== undefined) {
      updates.push('display_name = ?');
      params.push(displayName);
    }
    if (avatarColor !== undefined) {
      updates.push('avatar_color = ?');
      params.push(avatarColor);
    }
    if (updates.length) {
      params.push(req.userId);
      db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    }
    const user = db
      .prepare(
        'SELECT id, username, display_name, avatar_color FROM users WHERE id = ?',
      )
      .get(req.userId);
    res.json({ user: toCamel(user) });
  }),
);
