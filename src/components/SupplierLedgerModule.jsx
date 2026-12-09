import React, { useState, useMemo } from "react";
import EmptyState from "./EmptyState";
import AmountInput from "./AmountInput";

const inputClass =
  "w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-sm text-emerald-950 placeholder:text-emerald-900/40 focus:border-emerald-600 focus:outline-none";
const labelClass = "block text-xs font-medium text-emerald-900 mb-1";
const cardClass = "rounded-2xl border border-emerald-200/85 bg-white p-5 shadow-2xs";
const primaryBtn =
  "rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 transition-colors cursor-pointer";

const formatMoney = (val) =>
  Number(val || 0).toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

export default function SupplierLedgerModule({
  items,
  suppliers,
  ledgerEntries,
  onAddSupplier,
  onAddLedgerEntry,
}) {
  const [supplierName, setSupplierName] = useState("");
  const [phone, setPhone] = useState("");
  const [openingBalance, setOpeningBalance] = useState("");

  const [supErr, setSupErr] = useState("");
  const [entryErr, setEntryErr] = useState("");
  const [selectedSupplierId, setSelectedSupplierId] = useState("");
  const [entryKind, setEntryKind] = useState("purchase");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [itemId, setItemId] = useState("");
  const [quantity, setQuantity] = useState("");

  const activeItemId = itemId || items[0]?.id || "";
  const activeSupplierId = selectedSupplierId || suppliers[0]?.id || "";

  const SAVE_FAIL = "Could not save. Check your internet connection and try again.";

  const handleCreateSupplier = async (e) => {
    e.preventDefault();
    if (!supplierName.trim()) return setSupErr("Enter the supplier name before adding.");
    try {
      await onAddSupplier({ name: supplierName, phone, openingBalance });
      setSupplierName("");
      setPhone("");
      setOpeningBalance("");
      setSupErr("");
    } catch {
      setSupErr(SAVE_FAIL);
    }
  };

  const handleCreateEntry = async (e) => {
    e.preventDefault();
    if (suppliers.length === 0)
      return setEntryErr("You have no suppliers yet. Add a supplier in \"Add Supplier\" first, then record entries.");
    if (!date) return setEntryErr("Choose the entry date.");
    if (entryKind === "purchase") {
      if (items.length === 0)
        return setEntryErr("You have no stock items yet. Add the item in the Stock tab first, then record the purchase.");
      if (!(Number(quantity) > 0)) return setEntryErr("Enter the quantity purchased (at least 1).");
      if (!(Number(billAmount) > 0)) return setEntryErr("Enter the purchase bill amount.");
    } else if (!(Number(paidAmount) > 0)) {
      return setEntryErr("Enter the amount paid to the supplier.");
    }
    try {
      await onAddLedgerEntry({
        supplierId: activeSupplierId,
        date,
        entryKind,
        description,
        billAmount: entryKind === "purchase" ? billAmount : 0,
        paidAmount,
        itemId: activeItemId,
        quantity,
      });
      setQuantity("");
      setDescription("");
      setBillAmount("");
      setPaidAmount("");
      setEntryErr("");
    } catch {
      setEntryErr(SAVE_FAIL);
    }
  };

  const supplierRows = useMemo(() => {
    const filtered = ledgerEntries.filter((row) => row.supplierId === activeSupplierId);
    let runningBalance = 0;

    return filtered.map((row) => {
      const credit = Number(row.credit) || 0;
      const debit = Number(row.debit) || 0;
      runningBalance = runningBalance + credit - debit;
      return {
        ...row,
        credit,
        debit,
        balance: runningBalance,
      };
    });
  }, [ledgerEntries, activeSupplierId]);

  const currentBalance =
    supplierRows.length > 0 ? supplierRows[supplierRows.length - 1].balance : 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={handleCreateSupplier} className={cardClass}>
          <h2 className="text-base font-semibold text-emerald-950">Add Supplier</h2>
          <p className="mt-0.5 text-xs text-emerald-800/75">
            Create a supplier account for your shop ledger.
          </p>

          <div className="mt-4 space-y-3.5">
            <div>
              <label className={labelClass} htmlFor="sup-name">
                Supplier Name
              </label>
              <input
                id="sup-name"
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="e.g. City Garments"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass} htmlFor="sup-phone">
                  Phone (Optional)
                </label>
                <input
                  id="sup-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300-0000000"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="sup-opening">
                  Opening Balance
                </label>
                <AmountInput
                  id="sup-opening"
                  value={openingBalance}
                  onChange={setOpeningBalance}
                  placeholder="0"
                  className={inputClass}
                />
              </div>
            </div>

            {supErr && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {supErr}
              </p>
            )}
            <button type="submit" className={primaryBtn}>
              Add Supplier
            </button>
          </div>
        </form>

        <form onSubmit={handleCreateEntry} className={cardClass}>
          <h2 className="text-base font-semibold text-emerald-950">
            Record Purchase or Payment
          </h2>
          <p className="mt-0.5 text-xs text-emerald-800/75">
            Log stock purchase (Credit) or payment made (Debit).
          </p>

          {suppliers.length === 0 && (
            <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              No suppliers yet. Add a supplier in "Add Supplier" first, then you can record purchases and payments.
            </p>
          )}
          {suppliers.length > 0 && entryKind === "purchase" && items.length === 0 && (
            <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              No stock items yet. Add the item in the Stock tab first so a purchase can update your stock.
            </p>
          )}

          <div className="mt-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass} htmlFor="ledger-sup">
                  Supplier
                </label>
                <select
                  id="ledger-sup"
                  value={activeSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  className={inputClass}
                  disabled={suppliers.length === 0}
                >
                  {suppliers.length === 0 ? (
                    <option value="">Add a supplier first</option>
                  ) : (
                    suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className={labelClass} htmlFor="ledger-date">
                  Date
                </label>
                <input
                  id="ledger-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEntryKind("purchase")}
                className={`flex-1 rounded-xl py-2 text-xs font-medium border cursor-pointer ${
                  entryKind === "purchase"
                    ? "bg-emerald-100 border-emerald-500 text-emerald-950"
                    : "bg-white border-emerald-200 text-emerald-800"
                }`}
              >
                Stock Purchase
              </button>
              <button
                type="button"
                onClick={() => setEntryKind("payment")}
                className={`flex-1 rounded-xl py-2 text-xs font-medium border cursor-pointer ${
                  entryKind === "payment"
                    ? "bg-emerald-100 border-emerald-500 text-emerald-950"
                    : "bg-white border-emerald-200 text-emerald-800"
                }`}
              >
                Payment Only
              </button>
            </div>

            {entryKind === "purchase" ? (
              <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass} htmlFor="purchase-item">
                    Item Purchased
                  </label>
                  <select
                    id="purchase-item"
                    value={activeItemId}
                    onChange={(e) => setItemId(e.target.value)}
                    className={inputClass}
                  >
                    {items.length === 0 && <option value="">Add items in Stock tab first</option>}
                    {items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="purchase-qty">
                    Quantity (pcs)
                  </label>
                  <AmountInput integer
                    id="purchase-qty"
                    value={quantity}
                    onChange={setQuantity}
                    placeholder="e.g. 60"
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass} htmlFor="bill-amt">
                    Purchase Bill (Credit)
                  </label>
                  <AmountInput
                    id="bill-amt"
                    value={billAmount}
                    onChange={setBillAmount}
                    placeholder="Purchase amount"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="paid-with-bill">
                    Paid Now (Debit, Optional)
                  </label>
                  <AmountInput
                    id="paid-with-bill"
                    value={paidAmount}
                    onChange={setPaidAmount}
                    placeholder="0"
                    className={inputClass}
                  />
                </div>
              </div>
              </>
            ) : (
              <div>
                <label className={labelClass} htmlFor="paid-only">
                  Amount Paid (Debit)
                </label>
                <AmountInput
                  id="paid-only"
                  value={paidAmount}
                  onChange={setPaidAmount}
                  placeholder="Amount paid to supplier"
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label className={labelClass} htmlFor="ledger-desc">
                Details / Notes
              </label>
              <input
                id="ledger-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  entryKind === "purchase"
                    ? "e.g. 60 pcs T-shirts purchase"
                    : "e.g. Payment sent to supplier"
                }
                className={inputClass}
              />
            </div>

            {entryErr && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {entryErr}
              </p>
            )}
            <button type="submit" className={primaryBtn}>
              Save Ledger Entry
            </button>
          </div>
        </form>
      </div>

      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-emerald-950">Supplier Ledger</h2>
            <p className="mt-0.5 text-xs text-emerald-800/75">
              Credit increases balance payable; Debit decreases balance payable.
            </p>
          </div>

          {suppliers.length > 0 && (
            <div className="flex flex-wrap items-center gap-4">
              <select
                aria-label="Select supplier ledger"
                value={activeSupplierId}
                onChange={(e) => setSelectedSupplierId(e.target.value)}
                className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-sm font-medium text-emerald-950 focus:border-emerald-600 focus:outline-none"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2 text-right">
                <span className="block text-[11px] uppercase tracking-wider text-emerald-800/75">
                  Balance Payable
                </span>
                <span className="text-base font-bold text-emerald-950">
                  {formatMoney(currentBalance)}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 overflow-x-auto">
          {suppliers.length === 0 ? (
            <EmptyState
              title="No suppliers added yet"
              message="Add a supplier above to start maintaining a debit/credit ledger."
            />
          ) : supplierRows.length === 0 ? (
            <EmptyState
              title="No ledger entries yet"
              message="Record a stock purchase or payment above to see the ledger."
            />
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-emerald-200 text-xs font-medium text-emerald-900/75">
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 px-3">Details</th>
                  <th className="py-2.5 px-3 text-right">Credit (+)</th>
                  <th className="py-2.5 px-3 text-right">Debit (-)</th>
                  <th className="py-2.5 pl-3 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100 text-sm">
                {supplierRows.map((row) => (
                  <tr key={row.id} className="hover:bg-emerald-50/50">
                    <td className="py-3 pr-3 whitespace-nowrap text-emerald-950">
                      {row.date}
                    </td>
                    <td className="py-3 px-3 text-emerald-950">{row.description}</td>
                    <td className="py-3 px-3 text-right font-medium text-emerald-900">
                      {row.credit > 0 ? formatMoney(row.credit) : "—"}
                    </td>
                    <td className="py-3 px-3 text-right font-medium text-emerald-700">
                      {row.debit > 0 ? formatMoney(row.debit) : "—"}
                    </td>
                    <td className="py-3 pl-3 text-right font-semibold text-emerald-950">
                      {formatMoney(row.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
