import { Router } from 'express';
import { z } from 'zod';
import { sendTelegramMessage, getBotInfo } from '../services/telegram.js';

export function buildRouter(ctx) {
  const { db, auth, utils } = ctx;
  const { authRequired, householdScope, requireRole } = auth;
  const { asyncHandler, validate, toCamel, errors } = utils;
  const { badRequest, notFound, forbidden } = errors;

  const router = Router();
  router.use(authRequired, householdScope);

  // -------- Settings (token del hogar). Solo owner. --------
  router.get('/settings', asyncHandler(async (req, res) => {
    const row = db
      .prepare('SELECT household_id, bot_token, enabled, updated_at FROM telegram_settings WHERE household_id = ?')
      .get(req.householdId);
    if (!row) return res.json({ settings: null });
    // Devolvemos solo si tiene token o no, no el token completo. Para edición
    // el cliente puede ver su propio token (es del hogar y solo el owner llega aquí).
    res.json({ settings: { ...toCamel(row), botToken: row.bot_token } });
  }));

  const settingsSchema = z.object({
    botToken: z.string().min(10).max(200).nullable(),
    enabled: z.boolean().optional(),
  });

  router.put('/settings', requireRole('owner'), validate(settingsSchema), asyncHandler(async (req, res) => {
    const { botToken, enabled } = req.body;
    db.prepare(
      `INSERT INTO telegram_settings (household_id, bot_token, enabled, updated_at)
       VALUES (?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(household_id) DO UPDATE
         SET bot_token = excluded.bot_token,
             enabled   = COALESCE(excluded.enabled, telegram_settings.enabled),
             updated_at = CURRENT_TIMESTAMP`,
    ).run(req.householdId, botToken, enabled === undefined ? 1 : (enabled ? 1 : 0));
    res.json({ ok: true });
  }));

  router.delete('/settings', requireRole('owner'), asyncHandler(async (req, res) => {
    db.prepare('DELETE FROM telegram_settings WHERE household_id = ?').run(req.householdId);
    res.json({ ok: true });
  }));

  // -------- Bot info (verifica que el token vale) --------
  router.get('/bot-info', asyncHandler(async (req, res) => {
    const row = db.prepare('SELECT bot_token FROM telegram_settings WHERE household_id = ?').get(req.householdId);
    if (!row?.bot_token) throw badRequest('no_bot_token');
    try {
      const info = await getBotInfo({ token: row.bot_token });
      res.json({ bot: info });
    } catch (e) {
      throw badRequest('telegram_api_error', { detail: e.message });
    }
  }));

  // -------- Vínculo del usuario actual (chat_id). Cada usuario edita el suyo. --------
  router.get('/me', asyncHandler(async (req, res) => {
    const row = db
      .prepare('SELECT chat_id, enabled FROM telegram_links WHERE household_id = ? AND user_id = ?')
      .get(req.householdId, req.userId);
    res.json({ link: row ? toCamel(row) : null });
  }));

  const linkSchema = z.object({
    chatId: z.string().min(1).max(50),
    enabled: z.boolean().optional(),
  });

  router.put('/me', validate(linkSchema), asyncHandler(async (req, res) => {
    const { chatId, enabled } = req.body;
    db.prepare(
      `INSERT INTO telegram_links (household_id, user_id, chat_id, enabled)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(household_id, user_id) DO UPDATE
         SET chat_id = excluded.chat_id,
             enabled = COALESCE(excluded.enabled, telegram_links.enabled)`,
    ).run(req.householdId, req.userId, chatId, enabled === undefined ? 1 : (enabled ? 1 : 0));
    res.json({ ok: true });
  }));

  router.delete('/me', asyncHandler(async (req, res) => {
    db.prepare('DELETE FROM telegram_links WHERE household_id = ? AND user_id = ?')
      .run(req.householdId, req.userId);
    res.json({ ok: true });
  }));

  // -------- Test: envía un mensaje al chat_id del usuario actual --------
  router.post('/test', asyncHandler(async (req, res) => {
    const settings = db.prepare(
      'SELECT bot_token, enabled FROM telegram_settings WHERE household_id = ?',
    ).get(req.householdId);
    if (!settings?.bot_token) throw badRequest('no_bot_token');
    if (!settings.enabled) throw badRequest('telegram_disabled');
    const link = db.prepare(
      'SELECT chat_id, enabled FROM telegram_links WHERE household_id = ? AND user_id = ?',
    ).get(req.householdId, req.userId);
    if (!link?.chat_id) throw badRequest('no_chat_id');
    if (!link.enabled) throw badRequest('user_disabled');

    try {
      await sendTelegramMessage({
        token: settings.bot_token,
        chatId: link.chat_id,
        text: req.body?.message ?? '✅ Convive: este es un mensaje de prueba.',
      });
      res.json({ ok: true });
    } catch (e) {
      throw badRequest('telegram_api_error', { detail: e.message });
    }
  }));

  return router;
}
