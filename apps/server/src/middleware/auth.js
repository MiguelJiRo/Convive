import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db/index.js';
import { unauthorized, forbidden } from '../utils/errors.js';

export function authRequired(req, _res, next) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(unauthorized('missing_token'));
  try {
    const payload = jwt.verify(token, config.jwt.secret);
    req.userId = payload.sub;
    next();
  } catch {
    next(unauthorized('invalid_token'));
  }
}

export function householdScope(req, _res, next) {
  const raw = req.headers['x-household-id'] ?? req.query.householdId;
  if (!raw) return next(forbidden('household_required'));
  const householdId = Number(raw);
  if (!Number.isFinite(householdId)) return next(forbidden('household_invalid'));
  const member = db
    .prepare('SELECT role FROM household_members WHERE household_id = ? AND user_id = ?')
    .get(householdId, req.userId);
  if (!member) return next(forbidden('not_a_member'));
  req.householdId = householdId;
  req.role = member.role;
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!roles.includes(req.role)) return next(forbidden('insufficient_role'));
    next();
  };
}
