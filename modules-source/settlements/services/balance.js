// Balance neto del hogar y sugerencia greedy de liquidaciones.
// Recibe `db` por inyección.

export function makeBalanceService(db) {
  function computeBalance(householdId) {
    const members = db.prepare(
      `SELECT u.id, u.display_name, u.avatar_color
       FROM household_members hm JOIN users u ON u.id = hm.user_id
       WHERE hm.household_id = ?`,
    ).all(householdId);

    const balanceByUser = new Map(members.map((m) => [m.id, 0]));

    const expenses = db.prepare(
      `SELECT e.id, e.amount, e.paid_by FROM expenses e
       WHERE e.household_id = ? AND e.is_private = 0`,
    ).all(householdId);

    for (const e of expenses) {
      const splits = db
        .prepare('SELECT user_id, amount FROM expense_splits WHERE expense_id = ?')
        .all(e.id);
      const paidByShare = splits.find((s) => s.user_id === e.paid_by)?.amount ?? 0;
      balanceByUser.set(e.paid_by, (balanceByUser.get(e.paid_by) ?? 0) + (e.amount - paidByShare));
      for (const s of splits) {
        if (s.user_id === e.paid_by) continue;
        balanceByUser.set(s.user_id, (balanceByUser.get(s.user_id) ?? 0) - s.amount);
      }
    }

    const settlements = db
      .prepare('SELECT from_user, to_user, amount FROM settlements WHERE household_id = ?')
      .all(householdId);
    for (const s of settlements) {
      balanceByUser.set(s.from_user, (balanceByUser.get(s.from_user) ?? 0) + s.amount);
      balanceByUser.set(s.to_user, (balanceByUser.get(s.to_user) ?? 0) - s.amount);
    }

    return members.map((m) => ({
      userId: m.id,
      displayName: m.display_name,
      avatarColor: m.avatar_color,
      balance: Math.round((balanceByUser.get(m.id) ?? 0) * 100) / 100,
    }));
  }

  function suggestSettlements(householdId) {
    const balances = computeBalance(householdId);
    const debtors = balances.filter((b) => b.balance < -0.01).map((b) => ({ ...b }));
    const creditors = balances.filter((b) => b.balance > 0.01).map((b) => ({ ...b }));
    const out = [];
    let i = 0, j = 0;
    while (i < debtors.length && j < creditors.length) {
      const pay = Math.min(-debtors[i].balance, creditors[j].balance);
      if (pay < 0.01) break;
      out.push({
        fromUserId: debtors[i].userId,
        toUserId: creditors[j].userId,
        amount: Math.round(pay * 100) / 100,
      });
      debtors[i].balance += pay;
      creditors[j].balance -= pay;
      if (Math.abs(debtors[i].balance) < 0.01) i++;
      if (Math.abs(creditors[j].balance) < 0.01) j++;
    }
    return out;
  }

  return { computeBalance, suggestSettlements };
}
