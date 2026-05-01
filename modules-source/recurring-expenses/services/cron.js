function addToDate(dateStr, frequency, dayOfPeriod) {
  const d = new Date(dateStr + 'T00:00:00Z');
  switch (frequency) {
    case 'daily': d.setUTCDate(d.getUTCDate() + 1); break;
    case 'weekly': d.setUTCDate(d.getUTCDate() + 7); break;
    case 'monthly': {
      d.setUTCMonth(d.getUTCMonth() + 1);
      if (dayOfPeriod) {
        const dim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
        d.setUTCDate(Math.min(dayOfPeriod, dim));
      }
      break;
    }
    case 'yearly': d.setUTCFullYear(d.getUTCFullYear() + 1); break;
  }
  return d.toISOString().slice(0, 10);
}

export function makeRunDueRecurringExpenses(ctx, computeSplits) {
  const { db, tx, notifyHousehold } = ctx;
  return function runDueRecurringExpenses() {
    const today = new Date().toISOString().slice(0, 10);
    const rows = db
      .prepare('SELECT * FROM recurring_expenses WHERE active = 1 AND next_run <= ?')
      .all(today);
    let count = 0;
    for (const r of rows) {
      const members = db
        .prepare('SELECT user_id FROM household_members WHERE household_id = ?')
        .all(r.household_id)
        .map((m) => m.user_id);
      if (!members.includes(r.paid_by)) continue;
      const splits = computeSplits({
        amount: r.amount, splitType: r.split_type,
        splitValue: r.split_value ? JSON.parse(r.split_value) : null,
        paidBy: r.paid_by, memberIds: members,
      });
      tx(() => {
        const info = db.prepare(
          `INSERT INTO expenses (household_id, amount, description, category_id, paid_by, split_type, split_value, date, payment_status, recurring_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
        ).run(
          r.household_id, r.amount, r.description, r.category_id, r.paid_by,
          r.split_type, r.split_value, r.next_run, r.id,
        );
        const eid = info.lastInsertRowid;
        const ins = db.prepare(
          'INSERT INTO expense_splits (expense_id, user_id, amount, paid) VALUES (?, ?, ?, ?)',
        );
        for (const s of splits) ins.run(eid, s.userId, s.amount, s.userId === r.paid_by ? 1 : 0);
        const newRun = addToDate(r.next_run, r.frequency, r.day_of_period);
        db.prepare('UPDATE recurring_expenses SET next_run = ? WHERE id = ?').run(newRun, r.id);
      })();
      notifyHousehold(r.household_id, {
        type: 'expense_recurring',
        message: `Gasto recurrente generado: ${r.description}`,
        refTable: 'recurring_expenses', refId: r.id,
      });
      count++;
    }
    return count;
  };
}
