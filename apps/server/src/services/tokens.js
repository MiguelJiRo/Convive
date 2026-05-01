import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { config } from '../config.js';
import { db } from '../db/index.js';

export function signAccessToken(userId) {
  return jwt.sign({ sub: userId }, config.jwt.secret, { expiresIn: config.jwt.ttl });
}

export function issueRefreshToken(userId) {
  const raw = crypto.randomBytes(48).toString('base64url');
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  const expires = new Date(Date.now() + config.jwt.refreshTtlDays * 86400_000);
  db.prepare(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)`,
  ).run(userId, hash, expires.toISOString());
  return { raw, expires };
}

export function consumeRefreshToken(raw) {
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  const row = db
    .prepare(
      `SELECT id, user_id, expires_at, revoked FROM refresh_tokens WHERE token_hash = ?`,
    )
    .get(hash);
  if (!row || row.revoked) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE id = ?').run(row.id);
  return { userId: row.user_id };
}

export function revokeAllTokensForUser(userId) {
  db.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE user_id = ?').run(userId);
}
