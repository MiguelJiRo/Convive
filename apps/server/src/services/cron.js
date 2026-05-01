import { db, tx } from '../db/index.js';
import { notify } from './notifications.js';

function addToDate(dateStr, frequency) {
  const d = new Date(dateStr + 'T00:00:00Z');
  switch (frequency) {
    case 'daily':
      d.setUTCDate(d.getUTCDate() + 1);
      break;
    case 'weekly':
      d.setUTCDate(d.getUTCDate() + 7);
      break;
    case 'monthly':
      d.setUTCMonth(d.getUTCMonth() + 1);
      break;
    case 'yearly':
      d.setUTCFullYear(d.getUTCFullYear() + 1);
      break;
  }
  return d.toISOString().slice(0, 10);
}

export function runDueRecurringTasks() {
  const today = new Date().toISOString().slice(0, 10);
  const monthYear = today.slice(0, 7);
  const rows = db
    .prepare('SELECT * FROM recurring_tasks WHERE active = 1 AND next_run <= ?')
    .all(today);
  let count = 0;
  for (const r of rows) {
    const rotation = r.rotation_users ? JSON.parse(r.rotation_users) : [];
    let assignedTo = null;
    let nextIndex = r.rotation_index;
    if (rotation.length) {
      const validMembers = db
        .prepare('SELECT user_id FROM household_members WHERE household_id = ?')
        .all(r.household_id)
        .map((m) => m.user_id);
      const filtered = rotation.filter((id) => validMembers.includes(id));
      if (filtered.length) {
        assignedTo = filtered[r.rotation_index % filtered.length];
        nextIndex = (r.rotation_index + 1) % filtered.length;
      }
    }
    const owner = db
      .prepare(
        `SELECT user_id FROM household_members WHERE household_id = ? AND role = 'owner' ORDER BY joined_at ASC LIMIT 1`,
      )
      .get(r.household_id);
    if (!owner) continue;
    tx(() => {
      const info = db
        .prepare(
          `INSERT INTO tasks
            (household_id, title, description, priority, status, month_year, created_by, assigned_to, recurring_id)
           VALUES (?, ?, ?, ?, 'new', ?, ?, ?, ?)`,
        )
        .run(
          r.household_id,
          r.title,
          r.description,
          r.priority,
          monthYear,
          owner.user_id,
          assignedTo,
          r.id,
        );
      const newRun = addToDate(r.next_run, r.frequency);
      db.prepare('UPDATE recurring_tasks SET next_run = ?, rotation_index = ? WHERE id = ?').run(newRun, nextIndex, r.id);
      if (assignedTo) {
        notify({
          userId: assignedTo,
          householdId: r.household_id,
          type: 'task_assigned',
          message: `Te toca: ${r.title}`,
          refTable: 'tasks',
          refId: Number(info.lastInsertRowid),
        });
      }
    })();
    count++;
  }
  return count;
}
