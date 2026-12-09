// Run: node src/lib/statement.test.js
import assert from "node:assert/strict";
import { buildStatement, withBalance } from "./statement.js";

const all = withBalance([
  { date: "2026-11-20", credit: 5000, debit: 0 },
  { date: "2026-12-02", credit: 100000, debit: 0 },
  { date: "2026-12-02", credit: 0, debit: 20000 },
  { date: "2026-12-15", credit: 0, debit: 30000 },
  { date: "2027-01-03", credit: 8000, debit: 0 },
]);
assert.equal(all.at(-1).balance, 63000);

// December only: starts from what was owed at the end of November.
const dec = buildStatement(all, "2026-12-01", "2026-12-31");
assert.equal(dec.opening, 5000);
assert.equal(dec.rows.length, 3);
assert.equal(dec.totalCredit, 100000);
assert.equal(dec.totalDebit, 50000);
assert.equal(dec.closing, 55000);
assert.equal(dec.closing, dec.rows.at(-1).balance); // statement closing == ledger balance on that date

// Boundaries are inclusive; empty range keeps the balance brought forward.
assert.equal(buildStatement(all, "2026-12-15", "2026-12-15").rows.length, 1);
const none = buildStatement(all, "2026-12-20", "2026-12-25");
assert.deepEqual([none.rows.length, none.opening, none.closing], [0, 55000, 55000]);

// No filter = everything, nothing brought forward.
const full = buildStatement(all);
assert.deepEqual([full.opening, full.rows.length, full.closing], [0, 5, 63000]);
console.log("ok");
