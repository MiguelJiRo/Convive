import { db } from '../db/index.js';
import { emit } from '../plugins/eventBus.js';

// El núcleo solo guarda la notificación in-app y emite un evento.
// Los módulos (telegram-notifications, web-push, …) escuchan
// 'notification.created' y deciden si reenviar al usuario por su canal.

export function notify({ userId, householdId = null, type, message, refTable = null, refId = null }) {
  const info = db.prepare(
    `INSERT INTO notifications (user_id, household_id, type, message, ref_table, ref_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(userId, householdId, type, message, refTable, refId);

  emit('notification.created', {
    id: Number(info.lastInsertRowid),
    userId,
    householdId,
    type,
    message,
    refTable,
    refId,
  });
}

export function notifyHousehold(householdId, payload) {
  const members = db
    .prepare('SELECT user_id FROM household_members WHERE household_id = ?')
    .all(householdId);
  for (const m of members) notify({ ...payload, householdId, userId: m.user_id });
}
