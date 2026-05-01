// Cliente mínimo de la Bot API de Telegram. Aislamos el endpoint en una
// constante para que se pueda mockear desde tests.

export const TELEGRAM_API_BASE = process.env.TELEGRAM_API_BASE ?? 'https://api.telegram.org';

export async function sendTelegramMessage({ token, chatId, text }) {
  const url = `${TELEGRAM_API_BASE}/bot${token}/sendMessage`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body.ok === false) {
    const reason = body.description ?? `http_${r.status}`;
    const err = new Error(reason);
    err.status = r.status;
    throw err;
  }
  return body;
}

export async function getBotInfo({ token }) {
  const url = `${TELEGRAM_API_BASE}/bot${token}/getMe`;
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body.ok === false) {
    throw new Error(body.description ?? `http_${r.status}`);
  }
  return body.result;
}
