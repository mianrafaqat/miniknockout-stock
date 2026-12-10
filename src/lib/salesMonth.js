export const formatMoney = (val) =>
  Number(val || 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

// Local-time "YYYY-MM" (toISOString would be UTC and can show the wrong month near midnight).
export const today = () => {
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
};
export const currentMonth = () => today().slice(0, 7);

// Cash view: rent is charged for every day of the month; supplier cost counts only when PAID
// (ledger debits), never the credit bill, so a purchase on credit is not counted twice.
export function buildMonth({ month, dailyRent, monthlySalary, monthlyExpenses = [], daily, ledgerEntries, suppliers = [] }) {
  const [y, m] = month.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  const byDate = {};
  daily.forEach((d) => (byDate[d.date] = d));
  const paidByDate = {};
  const paidDetail = {}; // date -> { supplierId: amount }
  const nameOf = {};
  suppliers.forEach((x) => (nameOf[x.id] = x.name));
  ledgerEntries.forEach((e) => {
    const debit = Number(e.debit) || 0;
    if (debit > 0 && e.date?.startsWith(month)) {
      paidByDate[e.date] = (paidByDate[e.date] || 0) + debit;
      const d = (paidDetail[e.date] ||= {});
      d[e.supplierId] = (d[e.supplierId] || 0) + debit;
    }
  });

  const rows = [];
  for (let i = 1; i <= days; i++) {
    const date = `${month}-${String(i).padStart(2, "0")}`;
    const saved = byDate[date] || {};
    const sales = Number(saved.sales) || 0;
    const other = Number(saved.otherExpense) || 0;
    const supplierPaid = paidByDate[date] || 0;
    rows.push({
      date,
      sales,
      rent: dailyRent,
      supplierPaid,
      supplierDetail: Object.entries(paidDetail[date] || {}).map(([id, amount]) => ({ name: nameOf[id] || "Supplier", amount })),
      other,
      notes: saved.notes || "",
      net: sales - dailyRent - supplierPaid - other,
    });
  }

  const sum = (key) => rows.reduce((t, r) => t + r[key], 0);
  const totalSales = sum("sales");
  const rentTotal = sum("rent");
  const supplierTotal = sum("supplierPaid");
  const otherTotal = sum("other");
  const extras = monthlyExpenses.filter((x) => Number(x.amount) > 0);
  const extraTotal = extras.reduce((t, x) => t + Number(x.amount), 0);
  const totalExpenses = rentTotal + monthlySalary + extraTotal + supplierTotal + otherTotal;
  const net = totalSales - totalExpenses;
  return {
    rows,
    totalSales,
    rentTotal,
    salary: monthlySalary,
    extras,
    supplierTotal,
    otherTotal,
    totalExpenses,
    net,
    margin: totalSales > 0 ? (net / totalSales) * 100 : null,
  };
}
