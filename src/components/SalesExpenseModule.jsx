import React, { useEffect, useMemo, useRef, useState } from "react";
import AmountInput from "./AmountInput";
import { buildMonth, currentMonth, formatMoney, today } from "../lib/salesMonth";

// text-base (16px) on inputs stops iOS Safari from zooming in when a field is focused.
const inputClass =
  "w-full rounded-xl border border-emerald-200 bg-white px-4 py-3 text-base text-emerald-950 placeholder:text-emerald-900/40 focus:border-emerald-600 focus:outline-none";
const labelClass = "block text-sm font-medium text-emerald-900 mb-1.5";
const cardClass = "rounded-2xl border border-emerald-200/85 bg-white p-4 shadow-2xs sm:p-5";
const primaryBtn =
  "w-full rounded-xl bg-emerald-700 px-4 py-3.5 text-base font-semibold text-white hover:bg-emerald-800 active:bg-emerald-900 transition-colors cursor-pointer sm:w-auto sm:px-8";

const shiftMonth = (month, delta) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const dayLabel = (date) => {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const wk = dt.toLocaleString("en-US", { weekday: "short" });
  const mon = dt.toLocaleString("en-US", { month: "short" });
  return `${wk}, ${d} ${mon}`;
};

function StatCard({ label, value, tone }) {
  return (
    <div className={`rounded-2xl border p-3 text-center sm:p-4 ${tone || "border-emerald-200/85 bg-white"}`}>
      <p className="text-xs font-medium text-emerald-900/75">{label}</p>
      <p className="mt-1 text-xl font-bold text-emerald-950 sm:text-2xl">{value}</p>
    </div>
  );
}

function EntryForm({ month, date, onDateChange, rows, onSaveDay, formRef }) {
  const [sales, setSales] = useState("");
  const [other, setOther] = useState("");
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(false);

  const lastDay = `${month}-${String(rows.length).padStart(2, "0")}`;
  const row = rows.find((r) => r.date === date);
  // Load the day's saved values whenever the picked date (or that day's saved data) changes.
  useEffect(() => {
    setSales(row?.sales ? String(row.sales) : "");
    setOther(row?.other ? String(row.other) : "");
    setNotes(row?.notes || "");
    setSaved(false);
  }, [date, row?.sales, row?.other, row?.notes]);

  const submit = async (e) => {
    e.preventDefault();
    if (!date.startsWith(month)) return;
    await onSaveDay({ date, sales, otherExpense: other, notes });
    setSaved(true);
  };

  return (
    <form ref={formRef} onSubmit={submit} className={cardClass}>
      <h3 className="text-base font-semibold text-emerald-950">Add Sales &amp; Expense</h3>
      <p className="mt-0.5 text-xs text-emerald-800/75">Pick a day, enter the amounts, tap Save. Saving again for the same day replaces it.</p>
      <div className="mt-4 space-y-4">
        <div>
          <label className={labelClass} htmlFor="day-date">Date</label>
          <input id="day-date" type="date" required min={`${month}-01`} max={lastDay} value={date} onChange={(e) => e.target.value && onDateChange(e.target.value)} className={inputClass} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass} htmlFor="day-sales">Sales</label>
            <AmountInput id="day-sales" value={sales} onChange={setSales} placeholder="0" className={inputClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="day-other">Other Expense</label>
            <AmountInput id="day-other" value={other} onChange={setOther} placeholder="0" className={inputClass} />
          </div>
        </div>
        <div>
          <label className={labelClass} htmlFor="day-notes">Expense Notes (optional)</label>
          <input id="day-notes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Electricity bill" className={inputClass} />
        </div>
        <button type="submit" className={primaryBtn}>Save Day</button>
        {saved && <p className="text-sm font-medium text-emerald-700">Saved for {dayLabel(date)} ✓</p>}
      </div>
    </form>
  );
}

export default function SalesExpenseModule({ shop, daily, ledgerEntries, suppliers, onSaveDay, onSaveSettings }) {
  const [month, setMonth] = useState(currentMonth);
  const [rent, setRent] = useState(String(shop.dailyRent ?? 0));
  const [salary, setSalary] = useState(String(shop.monthlySalary ?? 0));
  const formRef = useRef(null);
  const [picked, setPicked] = useState(null);
  useEffect(() => setRent(String(shop.dailyRent ?? 0)), [shop.dailyRent]);
  useEffect(() => setSalary(String(shop.monthlySalary ?? 0)), [shop.monthlySalary]);

  const m = useMemo(
    () =>
      buildMonth({
        month,
        dailyRent: Number(shop.dailyRent) || 0,
        monthlySalary: Number(shop.monthlySalary) || 0,
        daily,
        ledgerEntries,
        suppliers,
      }),
    [month, shop.dailyRent, shop.monthlySalary, daily, ledgerEntries, suppliers]
  );

  const date = picked?.startsWith(month) ? picked : today().startsWith(month) ? today() : `${month}-01`;
  const changeMonth = (mo) => {
    setMonth(mo);
    setPicked(null);
  };

  const saveSettings = (e) => {
    e.preventDefault();
    onSaveSettings({ dailyRent: rent, monthlySalary: salary });
  };

  const editDay = (d) => {
    setPicked(d);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const monthTitle = new Date(`${month}-01T00:00`).toLocaleString("en-US", { month: "long", year: "numeric" });
  const netTone = m.net < 0 ? "border-red-200 bg-red-50" : "border-emerald-300 bg-emerald-100/60";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-emerald-950">Sales &amp; Expenses</h2>
        <div className="flex items-center gap-1 rounded-xl border border-emerald-200 bg-white">
          <button type="button" onClick={() => changeMonth(shiftMonth(month, -1))} aria-label="Previous month" className="px-3.5 py-2.5 text-lg text-emerald-800 cursor-pointer">‹</button>
          <span className="min-w-28 text-center text-sm font-semibold text-emerald-950">{monthTitle}</span>
          <button type="button" onClick={() => changeMonth(shiftMonth(month, 1))} aria-label="Next month" className="px-3.5 py-2.5 text-lg text-emerald-800 cursor-pointer">›</button>
        </div>
      </div>

      <EntryForm month={month} date={date} onDateChange={setPicked} rows={m.rows} onSaveDay={onSaveDay} formRef={formRef} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total Sales" value={formatMoney(m.totalSales)} />
        <StatCard label="Total Expenses" value={formatMoney(m.totalExpenses)} />
        <StatCard label="Net Monthly Cash" value={formatMoney(m.net)} tone={netTone} />
        <StatCard label="Profit Margin %" value={m.margin === null ? "—" : `${m.margin.toFixed(1)}%`} />
      </div>

      <section className="overflow-hidden rounded-2xl border border-emerald-200/85 bg-white shadow-2xs">
        <div className="px-4 pt-4 sm:px-5">
          <h3 className="text-base font-semibold text-emerald-950">{monthTitle} — Daily Register</h3>
          <p className="mt-0.5 pb-3 text-xs text-emerald-800/75">
            Tap any row to edit that day. Supplier payments come from the Supplier Ledger.
          </p>
        </div>
        <table className="w-full border-collapse text-sm tabular-nums">
          <thead>
            <tr className="bg-emerald-900 text-xs font-semibold text-white">
              <th className="px-3 py-2.5 text-left sm:px-4">Date</th>
              <th className="px-2 py-2.5 text-right sm:px-3">Sales</th>
              <th className="px-2 py-2.5 text-right sm:hidden">Expenses</th>
              <th className="hidden px-3 py-2.5 text-right sm:table-cell">Rent</th>
              <th className="hidden px-3 py-2.5 text-right sm:table-cell">Supplier Pay</th>
              <th className="hidden px-3 py-2.5 text-right sm:table-cell">Other</th>
              <th className="hidden px-3 py-2.5 text-left sm:table-cell">Notes</th>
              <th className="px-3 py-2.5 text-right sm:px-4">Net Cash</th>
            </tr>
          </thead>
          <tbody>
            {m.rows.map((r) => {
              const spent = r.rent + r.supplierPaid + r.other;
              const future = r.date > today();
              const picked_ = r.date === date;
              const [, , dd] = r.date.split("-");
              const dt = new Date(`${r.date}T00:00`);
              const wk = dt.toLocaleString("en-US", { weekday: "short" });
              const mon = dt.toLocaleString("en-US", { month: "short" });
              const dash = (v) => (v > 0 ? formatMoney(v) : <span className="text-emerald-900/30">—</span>);
              return (
                <tr
                  key={r.date}
                  onClick={() => editDay(r.date)}
                  className={`cursor-pointer border-b border-emerald-100 ${
                    picked_ ? "bg-amber-100" : future ? "text-emerald-900/45 hover:bg-emerald-50/60" : "odd:bg-emerald-50/40 hover:bg-emerald-50"
                  }`}
                >
                  <td className="px-3 py-3 sm:px-4">
                    <button type="button" className="text-left cursor-pointer" aria-label={`Edit ${r.date}`}>
                      <span className="font-semibold text-emerald-950">{Number(dd)} {mon}</span>{" "}
                      <span className="text-xs text-emerald-900/55">{wk}</span>
                      {(r.notes || r.supplierDetail.length > 0) && (
                        <span className="block max-w-36 truncate text-[11px] text-emerald-900/60 sm:hidden">
                          {[...r.supplierDetail.map((x) => `Paid ${x.name}`), r.notes].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </button>
                  </td>
                  <td className="px-2 py-3 text-right font-medium text-emerald-950 sm:px-3">{dash(r.sales)}</td>
                  <td className="px-2 py-3 text-right text-emerald-900 sm:hidden">{formatMoney(spent)}</td>
                  <td className="hidden px-3 py-3 text-right text-emerald-900 sm:table-cell">{formatMoney(r.rent)}</td>
                  <td className="hidden px-3 py-3 text-right text-emerald-900 sm:table-cell">{dash(r.supplierPaid)}
                    {r.supplierDetail.map((x) => (
                      <span key={x.name} className="block text-[11px] font-normal text-emerald-900/65">
                        {x.name}{r.supplierDetail.length > 1 ? ` ${formatMoney(x.amount)}` : ""}
                      </span>
                    ))}
                  </td>
                  <td className="hidden px-3 py-3 text-right text-emerald-900 sm:table-cell">{dash(r.other)}</td>
                  <td className="hidden max-w-48 truncate px-3 py-3 text-emerald-900/70 sm:table-cell">{r.notes}</td>
                  <td className={`px-3 py-3 text-right font-bold sm:px-4 ${r.net > 0 ? "bg-emerald-100 text-emerald-900" : r.net < 0 ? "bg-red-50 text-red-700" : "text-emerald-900/50"}`}>
                    {formatMoney(r.net)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="text-sm font-semibold text-emerald-950">
            <tr className="border-t-2 border-emerald-800 bg-emerald-50">
              <td className="px-3 py-3 sm:px-4">Daily Total</td>
              <td className="px-2 py-3 text-right sm:px-3">{formatMoney(m.totalSales)}</td>
              <td className="px-2 py-3 text-right sm:hidden">{formatMoney(m.rentTotal + m.supplierTotal + m.otherTotal)}</td>
              <td className="hidden px-3 py-3 text-right sm:table-cell">{formatMoney(m.rentTotal)}</td>
              <td className="hidden px-3 py-3 text-right sm:table-cell">{formatMoney(m.supplierTotal)}</td>
              <td className="hidden px-3 py-3 text-right sm:table-cell">{formatMoney(m.otherTotal)}</td>
              <td className="hidden sm:table-cell" />
              <td className="px-3 py-3 text-right sm:px-4">{formatMoney(m.totalSales - m.rentTotal - m.supplierTotal - m.otherTotal)}</td>
            </tr>
            <tr className="bg-emerald-50">
              <td className="px-3 py-2.5 sm:px-4">Monthly Salary</td>
              <td className="px-2 py-2.5 sm:px-3" />
              <td className="px-2 py-2.5 text-right sm:hidden">{formatMoney(m.salary)}</td>
              <td className="hidden sm:table-cell" colSpan={4} />
              <td className="px-3 py-2.5 text-right text-red-700 sm:px-4">{m.salary > 0 ? `-${formatMoney(m.salary)}` : "0"}</td>
            </tr>
            <tr className={m.net < 0 ? "bg-red-100 text-red-800" : "bg-emerald-800 text-white"}>
              <td className="px-3 py-3 sm:px-4" colSpan={2}>Net Monthly Cash</td>
              <td className="hidden sm:table-cell" colSpan={4} />
              <td className="sm:hidden" />
              <td className="px-3 py-3 text-right text-base font-bold sm:px-4">{formatMoney(m.net)}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <form onSubmit={saveSettings} className={cardClass}>
          <h3 className="text-base font-semibold text-emerald-950">Fixed Expenses</h3>
          <p className="mt-0.5 text-xs text-emerald-800/75">Applies to every month of this shop.</p>
          <div className="mt-4 space-y-4">
            <div>
              <label className={labelClass} htmlFor="daily-rent">Daily Rent</label>
              <AmountInput id="daily-rent" value={rent} onChange={setRent} className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="monthly-salary">Monthly Salary</label>
              <AmountInput id="monthly-salary" value={salary} onChange={setSalary} className={inputClass} />
            </div>
            <button type="submit" className={primaryBtn}>Save</button>
          </div>
        </form>

        <section className={cardClass}>
          <h3 className="text-base font-semibold text-emerald-950">Monthly Analysis</h3>
          <dl className="mt-3 divide-y divide-emerald-100 text-sm">
            {[
              ["Rent", m.rentTotal],
              ["Salary", m.salary],
              ["Supplier Payments", m.supplierTotal],
              ["Other Expenses", m.otherTotal],
              ["Total Expenses", m.totalExpenses, true],
              ["Total Sales", m.totalSales, true],
              ["Net Cash", m.net, true],
            ].map(([label, value, bold]) => (
              <div key={label} className="flex justify-between py-2.5">
                <dt className={bold ? "font-semibold text-emerald-950" : "text-emerald-900"}>{label}</dt>
                <dd className={bold ? "font-semibold text-emerald-950" : "text-emerald-900"}>{formatMoney(value)}</dd>
              </div>
            ))}
            <div className="flex justify-between py-2.5">
              <dt className="font-semibold text-emerald-950">Profit Margin</dt>
              <dd className="font-semibold text-emerald-950">{m.margin === null ? "—" : `${m.margin.toFixed(1)}%`}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
