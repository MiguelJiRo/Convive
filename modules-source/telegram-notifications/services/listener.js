import { sendTelegramMessage } from './telegram.js';

// Engancha el evento "notification.created" del núcleo y reenvía a Telegram
// si el usuario tiene un chat_id activo y la pref del tipo lo permite.
export function makeNotificationListener(ctx) {
  const { db, logger } = ctx;

  return (payload) => {
    const { userId, householdId, type, message } = payload ?? {};
    if (!userId || !householdId) return;

    const settings = db.prepare(
      'SELECT bot_token, enabled FROM telegram_settings WHERE household_id = ?',
    ).get(householdId);
    if (!settings?.bot_token || !settings.enabled) return;

    const link = db.prepare(
      'SELECT chat_id, enabled FROM telegram_links WHERE household_id = ? AND user_id = ?',
    ).get(householdId, userId);
    if (!link?.chat_id || !link.enabled) return;

    // Respeta la preferencia "channels" por tipo si el usuario la ha
    // configurado explícitamente. Si no hay registro, asumimos que sí
    // (conducta equivalente a la app antes de tener canales granulares).
    if (type) {
      const pref = db.prepare(
        'SELECT channels FROM notification_prefs WHERE user_id = ? AND type = ?',
      ).get(userId, type);
      if (pref) {
        try {
          const channels = JSON.parse(pref.channels || '{}');
          if (channels.telegram === false) return;
        } catch {}
      }
    }

    sendTelegramMessage({
      token: settings.bot_token,
      chatId: link.chat_id,
      text: message,
    }).catch((err) => {
      logger.error(`send failed for user ${userId}: ${err.message}`);
    });
  };
}
