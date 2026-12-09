// Run: node src/lib/salesMonth.test.js
import assert from "node:assert/strict";
import { buildMonth } from "./salesMonth.js";

const sales = [130000, 120000, 140000, 125000, 170000, 155000, 50000];
const daily = sales.map((s, i) => ({ date: `2026-12-0${i + 1}`, sales: s }));
const r = buildMonth({ month: "2026-12", dailyRent: 10000, monthlySalary: 75000, daily, ledgerEntries: [] });
// Matches the Google Sheet: 890,000 sales, 385,000 expenses, 505,000 net, 56.7%.
assert.equal(r.rows.length, 31);
assert.equal(r.totalSales, 890000);
assert.equal(r.totalExpenses, 385000);
assert.equal(r.net, 505000);
assert.equal(r.margin.toFixed(1), "56.7");
assert.equal(r.rows[0].net, 120000);
assert.equal(r.rows[7].net, -10000);

// Supplier payments count (debits only, this month only); credit bills do not.
const ledger = [
  { date: "2026-12-02", debit: 40000, credit: 0 },
  { date: "2026-12-02", debit: 0, credit: 100000 },
  { date: "2026-11-30", debit: 9999, credit: 0 },
];
const p = buildMonth({ month: "2026-12", dailyRent: 10000, monthlySalary: 75000, daily, ledgerEntries: ledger.map((e) => ({ ...e, supplierId: "s1" })), suppliers: [{ id: "s1", name: "City Garments" }] });
assert.deepEqual(p.rows[1].supplierDetail, [{ name: "City Garments", amount: 40000 }]);
assert.equal(p.supplierTotal, 40000);
assert.equal(p.rows[1].net, 120000 - 10000 - 40000);
assert.equal(p.totalExpenses, 425000);
console.log("ok");
