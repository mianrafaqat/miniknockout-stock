// rows: one supplier's ledger in order, each with credit, debit and the running `balance` after it.
// from/to: "YYYY-MM-DD" or "" (open ended), both inclusive.
export function buildStatement(rows, from = "", to = "") {
  const before = from ? rows.filter((r) => r.date < from) : [];
  const inRange = rows.filter((r) => (!from || r.date >= from) && (!to || r.date <= to));
  const opening = before.length ? before[before.length - 1].balance : 0;
  const totalCredit = inRange.reduce((t, r) => t + r.credit, 0);
  const totalDebit = inRange.reduce((t, r) => t + r.debit, 0);
  return { opening, rows: inRange, totalCredit, totalDebit, closing: opening + totalCredit - totalDebit };
}

// Adds the running balance (credit raises it, debit lowers it) over the whole ledger, never just the visible part.
export function withBalance(entries) {
  let balance = 0;
  return entries.map((e) => {
    const credit = Number(e.credit) || 0;
    const debit = Number(e.debit) || 0;
    balance += credit - debit;
    return { ...e, credit, debit, balance };
  });
}
