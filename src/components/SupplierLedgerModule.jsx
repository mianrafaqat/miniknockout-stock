import React, { useEffect, useRef, useState, useMemo } from "react";
import EmptyState from "./EmptyState";
import AmountInput from "./AmountInput";
import { useBusy } from "../hooks/useBusy";
import { useDialog } from "./DialogProvider";
import { today } from "../lib/salesMonth";
import { buildStatement } from "../lib/statement";

const inputClass =
  "w-full min-w-0 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-base sm:text-sm text-emerald-950 placeholder:text-emerald-900/40 focus:border-emerald-600 focus:outline-none";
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
  editId,
  onOpenSupplier,
  shopName,
  items,
  suppliers,
  ledgerEntries,
  onAddSupplier,
  onAddLedgerEntry,
  onUpdateLedgerEntry,
  onDeleteLedgerEntry,
  onUpdateSupplier,
  onDeleteSupplier,
}) {
  const { confirm, ask, alert } = useDialog();
  const [entryBusy, runEntry] = useBusy();

  const [entryErr, setEntryErr] = useState("");
  const [from, setFrom] = useState(""); // statement period, inclusive; "" = open ended
  const [to, setTo] = useState("");
  const [pdfBusy, runPdf] = useBusy();
  const [entryKind, setEntryKind] = useState("purchase");
  const [date, setDate] = useState(today);
  const [description, setDescription] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [paidAmount, setPaidAmount] = useState("");
  const [itemId, setItemId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [sets, setSets] = useState("");
  const [perSet, setPerSet] = useState("");
  const [pricePc, setPricePc] = useState("");
  const [editingId, setEditingId] = useState(null);
  const entryFormRef = useRef(null);

  const activeItemId = items.some((i) => i.id === itemId) ? itemId : items[0]?.id || "";
  // The URL segment is either a supplier id (open that supplier) or a purchase id (edit it, inside its supplier).
  const viewId = suppliers.some((x) => x.id === editId)
    ? editId
    : ledgerEntries.find((e) => e.id === editId)?.supplierId || "all";
  // The entry form defaults to the supplier being viewed, until you pick another in the form.
  const activeSupplierId = suppliers.some((x) => x.id === viewId) ? viewId : "";

  const SAVE_FAIL = "Could not save. Check your internet connection and try again.";

  const supplierTaken = (name, exceptId) =>
    suppliers.some((x) => x.id !== exceptId && x.name.trim().toLowerCase() === name.trim().toLowerCase());

  const addSupplier = async () => {
    let v = ["", "", ""];
    for (;;) {
      v = await ask({
        title: "Add supplier",
        confirmText: "Add Supplier",
        fields: [
          { label: "Supplier name", value: v[0], placeholder: "e.g. City Garments" },
          { label: "Phone (optional)", value: v[1], placeholder: "0300-0000000" },
          { label: "Opening balance (optional)", value: v[2], placeholder: "0", amount: true },
        ],
      });
      if (!v) return;
      const problem = !v[0].trim()
        ? "Enter the supplier name before adding."
        : supplierTaken(v[0])
          ? `"${v[0].trim()}" is already in your supplier list.`
          : "";
      if (problem) {
        await alert({ title: "Can't add supplier", message: problem });
        continue;
      }
      try {
        await onAddSupplier({ name: v[0], phone: v[1], openingBalance: v[2] });
        return;
      } catch {
        await alert({ title: "Could not save", message: SAVE_FAIL });
      }
    }
  };

  const activeSupplier = suppliers.find((x) => x.id === viewId); // undefined while viewing All

  const editSupplier = async () => {
    const v = await ask({
      title: "Edit supplier",
      fields: [
        { label: "Supplier name", value: activeSupplier.name },
        { label: "Phone (optional)", value: activeSupplier.phone || "" },
      ],
    });
    const name = v?.[0].trim();
    if (!name) return;
    if (supplierTaken(name, activeSupplier.id)) return alert({ title: "Name already used", message: `"${name}" is already in your supplier list.` });
    try {
      await onUpdateSupplier(activeSupplier.id, { name, phone: v[1] });
    } catch {
      alert({ title: "Could not save", message: SAVE_FAIL });
    }
  };

  // Sets x pieces per set fills Quantity; Quantity x price per piece fills the bill. Both stay editable.
  const fillBill = (qty, price) => {
    if (Number(qty) > 0 && Number(price) > 0) setBillAmount(String(Math.round(Number(qty) * Number(price) * 100) / 100));
  };
  const calc = (n, per, price) => {
    const qty = Number(n) * Number(per);
    if (qty > 0) setQuantity(String(qty));
    fillBill(qty > 0 ? qty : quantity, price);
  };
  const clearSets = () => (setSets(""), setPerSet(""), setPricePc(""));

  const removeSupplier = async () => {
    const ok = await confirm({
      title: `Delete ${activeSupplier.name}?`,
      message: "This removes the supplier from your list. It can't be undone.",
      confirmText: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await onDeleteSupplier(activeSupplier.id);
      onOpenSupplier(null);
    } catch (err) {
      alert({
        title: "Can't delete this supplier",
        message:
          err.message === "in-use"
            ? "This supplier has purchases or payments. Delete those entries from the ledger first, then delete the supplier."
            : SAVE_FAIL,
      });
    }
  };

  const cancelEdit = () => {
    clearSets();
    setEditingId(null);
    setEntryErr("");
    setQuantity("");
    setDescription("");
    setBillAmount("");
    setPaidAmount("");
  };

  // Payment made together with a purchase (new rows are linked by purchaseId; older ones matched by text).
  const paidWith = (purchase) => {
    const linked = ledgerEntries.filter((e) => e.purchaseId === purchase.id);
    const rows = linked.length
      ? linked
      : ledgerEntries.filter(
          (e) => !e.purchaseId && e.type === "payment" && e.supplierId === purchase.supplierId &&
            e.date === purchase.date && e.description === "Paid against purchase"
        ).slice(0, 1);
    return rows.reduce((t, e) => t + (Number(e.debit) || 0), 0);
  };

  const startEdit = (row) => {
    const target = row.purchaseId ? ledgerEntries.find((e) => e.id === row.purchaseId) || row : row;
    setEntryErr("");
    clearSets();
    setDate(target.date);
    setEditingId(target.id);
    if (target.type === "purchase") {
      setEntryKind("purchase");
      setItemId(target.itemId || "");
      setQuantity(String(target.quantity || ""));
      setBillAmount(String(target.credit || ""));
      setPaidAmount(String(paidWith(target) || ""));
      setDescription(target.description || "");
    } else {
      setEntryKind("payment");
      setPaidAmount(String(target.debit || ""));
      setDescription(target.description || "");
    }
    entryFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Arrived from the Stock tab ("Edit purchase"): open that purchase in the form once.
  const openedFor = useRef(null);
  useEffect(() => {
    if (!editId || openedFor.current === editId) return;
    const row = ledgerEntries.find((e) => e.id === editId);
    if (!row) return;
    openedFor.current = editId;
    startEdit(row);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, ledgerEntries]);

  const handleDelete = async (row) => {
    const isPurchase = row.type === "purchase";
    const ok = await confirm({
      title: isPurchase ? "Delete this purchase?" : "Delete this payment?",
      message: isPurchase
        ? `${row.quantity ? `${row.quantity} pcs, bill ${formatMoney(row.credit)}. ` : `Bill ${formatMoney(row.credit)}. `}The payment made with it is deleted too.${row.itemId ? ` Stock goes down by ${row.quantity} pcs.` : ""}`
        : `${formatMoney(row.debit)} paid on ${row.date}. The supplier balance goes up by that amount.`,
      confirmText: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      if (editingId === row.id) cancelEdit();
      await onDeleteLedgerEntry(row.id);
    } catch {
      setEntryErr(SAVE_FAIL);
    }
  };

  const handleCreateEntry = (e) => {
    e.preventDefault();
    if (suppliers.length === 0)
      return setEntryErr("You have no suppliers yet. Add a supplier in \"Add Supplier\" first, then record entries.");
    if (!date) return setEntryErr("Choose the entry date.");
    if (entryKind === "purchase") {
      if (items.length === 0)
        return setEntryErr("You have no stock items yet. Add the item in the Stock tab first, then record the purchase.");
      if (!(Number(quantity) > 0)) return setEntryErr("Enter the quantity purchased (at least 1).");
      if (!(Number(billAmount) > 0)) return setEntryErr("Enter the purchase bill amount.");
      if (Number(paidAmount) > Number(billAmount)) return setEntryErr("Paid Now can't be more than the purchase bill.");
    } else if (!(Number(paidAmount) > 0)) {
      return setEntryErr("Enter the amount paid to the supplier.");
    }
    const payload = {
      supplierId: activeSupplierId,
      date,
      entryKind,
      description,
      billAmount: entryKind === "purchase" ? billAmount : 0,
      paidAmount,
      itemId: activeItemId,
      quantity,
    };
    return runEntry(async () => {
      try {
        if (editingId) await onUpdateLedgerEntry(editingId, payload);
        else await onAddLedgerEntry(payload);
        setEditingId(null);
        clearSets();
        setQuantity("");
        setDescription("");
        setBillAmount("");
        setPaidAmount("");
        setEntryErr("");
      } catch {
        setEntryErr(SAVE_FAIL);
      }
    });
  };

  const supplierRows = useMemo(() => {
    const filtered = ledgerEntries.filter((row) => row.supplierId === viewId);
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
  }, [ledgerEntries, viewId]);

  // One row per supplier: what you owe them, biggest first.
  const summary = useMemo(() => {
    const by = {};
    ledgerEntries.forEach((e) => {
      const r = (by[e.supplierId] ||= { balance: 0, last: "" });
      r.balance += (Number(e.credit) || 0) - (Number(e.debit) || 0);
      if (e.date > r.last) r.last = e.date;
    });
    return suppliers
      .map((x) => ({ ...x, balance: by[x.id]?.balance || 0, last: by[x.id]?.last || "" }))
      .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name));
  }, [suppliers, ledgerEntries]);
  const totalPayable = summary.reduce((t, x) => t + x.balance, 0);
  const openLedger = (id) => {
    onOpenSupplier(id);
    window.scrollTo({ top: 0 });
  };

  const statement = useMemo(() => buildStatement(supplierRows, from, to), [supplierRows, from, to]);
  const visibleRows = statement.rows;
  const filtered = Boolean(from || to);

  const setPreset = (kind) => {
    const t = today();
    const [y, m] = t.split("-").map(Number);
    const pad = (n) => String(n).padStart(2, "0");
    if (kind === "all") return (setFrom(""), setTo(""));
    const mm = kind === "last" ? (m === 1 ? 12 : m - 1) : m;
    const yy = kind === "last" && m === 1 ? y - 1 : y;
    setFrom(`${yy}-${pad(mm)}-01`);
    setTo(`${yy}-${pad(mm)}-${pad(new Date(yy, mm, 0).getDate())}`);
  };

  // Phones with the share sheet get it (WhatsApp, email...); everything else downloads the file.
  const sharePdf = () =>
    runPdf(async () => {
      if (from && to && from > to) return alert({ title: "Check the dates", message: "The From date is after the To date." });
      try {
        const { buildLedgerPdf } = await import("../lib/ledgerPdf");
        const { blob, fileName } = buildLedgerPdf({ shopName: shopName || "Shop", supplier: activeSupplier, statement, from, to });
        const file = new File([blob], fileName, { type: "application/pdf" });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: `${activeSupplier.name} ledger` });
        } else {
          const url = URL.createObjectURL(blob);
          const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 10000);
        }
      } catch (err) {
        if (err?.name !== "AbortError") alert({ title: "Could not create the PDF", message: "Please try again." });
      }
    });

  const currentBalance =
    supplierRows.length > 0 ? supplierRows[supplierRows.length - 1].balance : 0;

  return (
    <div className="space-y-6">
      {!activeSupplier && (
        <button type="button" onClick={addSupplier} className={`${primaryBtn} w-full sm:w-auto`}>
          + Add Supplier
        </button>
      )}

      {activeSupplier && (
        <button type="button" onClick={() => onOpenSupplier(null)} className="text-sm font-medium text-emerald-700 hover:underline cursor-pointer">
          ← All suppliers
        </button>
      )}
      {activeSupplier && (
        <form ref={entryFormRef} onSubmit={handleCreateEntry} className={cardClass}>
          <h2 className="text-base font-semibold text-emerald-950">
            {editingId ? "Edit Entry" : "Record Purchase or Payment"}
          </h2>
          <p className="mt-0.5 text-xs text-emerald-800/75">
            {editingId
              ? "Changing a purchase also corrects your stock count and the supplier balance."
              : "Log stock purchase (Credit) or payment made (Debit)."}
          </p>

          {suppliers.length > 0 && entryKind === "purchase" && items.length === 0 && (
            <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              No stock items yet. Add the item in the Stock tab first so a purchase can update your stock.
            </p>
          )}

          <div className="mt-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 sm:col-span-1">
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
                disabled={!!editingId}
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
                disabled={!!editingId}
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
              <div className="grid grid-cols-3 gap-2 sm:gap-3 items-end">
                <div>
                  <label className={labelClass} htmlFor="p-sets">Total Sets</label>
                  <AmountInput integer id="p-sets" value={sets} placeholder="e.g. 5" className={inputClass}
                    onChange={(v) => (setSets(v), calc(v, perSet, pricePc))} />
                </div>
                <div>
                  <label className={labelClass} htmlFor="p-per">Pieces in One Set</label>
                  <AmountInput integer id="p-per" value={perSet} placeholder="e.g. 12" className={inputClass}
                    onChange={(v) => (setPerSet(v), calc(sets, v, pricePc))} />
                </div>
                <div className="">
                  <label className={labelClass} htmlFor="p-price">Price of One Piece</label>
                  <AmountInput id="p-price" value={pricePc} placeholder="e.g. 850" className={inputClass}
                    onChange={(v) => (setPricePc(v), calc(sets, perSet, v))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass} htmlFor="purchase-qty">
                    Quantity (pcs)
                  </label>
                  <AmountInput integer
                    id="purchase-qty"
                    value={quantity}
                    onChange={(v) => (setQuantity(v), fillBill(v, pricePc))}
                    placeholder="e.g. 60"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="bill-amt">
                    Purchase Bill (Credit)
                  </label>
                  <AmountInput
                    id="bill-amt"
                    value={billAmount}
                    onChange={setBillAmount}
                    placeholder="Bill amount"
                    className={inputClass}
                  />
                </div>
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
            <div className="flex gap-2">
              <button type="submit" disabled={entryBusy} className={`${primaryBtn} disabled:opacity-60`}>
                {entryBusy ? "Saving..." : editingId ? "Update Entry" : "Save Ledger Entry"}
              </button>
              {editingId && (
                <button type="button" onClick={cancelEdit} className="rounded-xl border border-emerald-300 px-4 py-2.5 text-sm font-medium text-emerald-900 hover:bg-emerald-50 cursor-pointer">
                  Cancel
                </button>
              )}
            </div>
          </div>
        </form>
      )}
      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-emerald-950">
              {activeSupplier ? `${activeSupplier.name} — Ledger` : "Supplier Ledger"}
            </h2>
            <p className="mt-0.5 text-xs text-emerald-800/75">
              {activeSupplier
                ? "Credit increases balance payable; Debit decreases balance payable."
                : "Everyone you owe, biggest balance first. Tap a supplier to open their ledger."}
            </p>
          </div>

          {suppliers.length > 0 && (
            <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
              {activeSupplier && (
                <>
                <button type="button" onClick={editSupplier} className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer">
                  Edit supplier
                </button>
                <button type="button" onClick={removeSupplier} className="text-xs font-medium text-red-700 hover:underline cursor-pointer">
                  Delete supplier
                </button>
                </>
              )}

              <div className="w-full rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2 text-right sm:w-auto">
                <span className="block text-[11px] uppercase tracking-wider text-emerald-800/75">
                  {activeSupplier ? "Balance Payable" : "Total Payable"}
                </span>
                <span className="text-base font-bold text-emerald-950">
                  {formatMoney(activeSupplier ? currentBalance : totalPayable)}
                </span>
              </div>
            </div>
          )}
        </div>

        {activeSupplier && supplierRows.length > 0 && (
          <div className="mt-4 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3 sm:p-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass} htmlFor="stmt-from">From</label>
                <input id="stmt-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass} htmlFor="stmt-to">To</label>
                <input id="stmt-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {[["this", "This month"], ["last", "Last month"], ["all", "All dates"]].map(([k, label]) => (
                <button key={k} type="button" onClick={() => setPreset(k)} className="rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100 cursor-pointer">
                  {label}
                </button>
              ))}
            </div>
            {filtered && (
              <p className="mt-3 text-xs text-emerald-900/80">
                Brought forward {formatMoney(statement.opening)} · Credit {formatMoney(statement.totalCredit)} · Debit {formatMoney(statement.totalDebit)} ·{" "}
                <span className="font-semibold">Closing {formatMoney(statement.closing)}</span>
              </p>
            )}
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          {suppliers.length === 0 ? (
            <EmptyState
              title="No suppliers added yet"
              message="Add a supplier below to start maintaining a debit/credit ledger."
            />
          ) : viewId === "all" ? (
            <ul className="divide-y divide-emerald-100">
              {summary.map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    onClick={() => openLedger(x.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-3 text-left hover:bg-emerald-50 cursor-pointer"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-emerald-950">{x.name}</span>
                      <span className="block truncate text-xs text-emerald-900/65">
                        {[x.phone, x.last && `Last entry ${x.last}`].filter(Boolean).join(" · ") || "No entries yet"}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-bold text-emerald-950">{formatMoney(x.balance)}</span>
                      <span className="block text-[11px] text-emerald-900/60">
                        {x.balance > 0 ? "payable" : x.balance < 0 ? "advance paid" : "settled"}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : supplierRows.length === 0 ? (
            <EmptyState
              title="No ledger entries yet"
              message="Record a stock purchase or payment above to see the ledger."
            />
          ) : visibleRows.length === 0 ? (
            <EmptyState title="No entries in this period" message="Change the From / To dates, or tap All dates." />
          ) : (
<>
            <table className="w-full table-fixed border-collapse text-left tabular-nums sm:hidden">
              <thead>
                <tr className="border-b border-emerald-200 text-[11px] font-medium text-emerald-900/75">
                  <th className="w-[34%] py-2 pr-2">Details</th>
                  <th className="px-1 py-2 text-right">Credit (+)</th>
                  <th className="px-1 py-2 text-right">Debit (-)</th>
                  <th className="py-2 pl-1 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100">
                {visibleRows.map((row) => (
                  <tr key={row.id} className="align-top">
                    <td className="py-2.5 pr-2">
                      <span className="block text-[11px] text-emerald-900/60">{row.date}</span>
                      <span className="block break-words text-xs font-medium text-emerald-950">{row.description}</span>
                      {row.type !== "opening" && (
                        <span className="mt-1 flex gap-3 text-[11px]">
                          {!(row.type === "purchase" && !row.itemId) && (
                            <button type="button" onClick={() => startEdit(row)} className="font-medium text-emerald-700 cursor-pointer">Edit</button>
                          )}
                          <button type="button" onClick={() => handleDelete(row)} className="font-medium text-red-700 cursor-pointer">Delete</button>
                        </span>
                      )}
                    </td>
                    <td className="px-1 py-2.5 text-right text-xs font-medium text-emerald-900">{row.credit > 0 ? formatMoney(row.credit) : "—"}</td>
                    <td className="px-1 py-2.5 text-right text-xs font-medium text-emerald-700">{row.debit > 0 ? formatMoney(row.debit) : "—"}</td>
                    <td className="py-2.5 pl-1 text-right text-xs font-semibold text-emerald-950">{formatMoney(row.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
                        <table className="hidden w-full text-left border-collapse sm:table">
              <thead>
                <tr className="border-b border-emerald-200 text-xs font-medium text-emerald-900/75">
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 px-3">Details</th>
                  <th className="py-2.5 px-3 text-right">Credit (+)</th>
                  <th className="py-2.5 px-3 text-right">Debit (-)</th>
                  <th className="py-2.5 pl-3 text-right">Balance</th>
                  <th className="py-2.5 pl-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100 text-sm">
                {visibleRows.map((row) => (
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
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      {row.type !== "opening" && (
                        <>
                          {!(row.type === "purchase" && !row.itemId) && (
                            <button type="button" onClick={() => startEdit(row)} className="mr-3 text-xs font-medium text-emerald-700 hover:underline cursor-pointer">
                              Edit
                            </button>
                          )}
                          <button type="button" onClick={() => handleDelete(row)} className="text-xs font-medium text-red-700 hover:underline cursor-pointer">
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </>
          )}
        </div>
        {activeSupplier && supplierRows.length > 0 && (
          <div className="mt-5 border-t border-emerald-100 pt-4">
            <button type="button" onClick={sharePdf} disabled={pdfBusy} className={`${primaryBtn} w-full sm:w-auto disabled:opacity-60`}>
              {pdfBusy ? "Preparing..." : filtered ? "Share PDF (selected dates)" : "Share PDF"}
            </button>
          </div>
        )}
      </section>

    </div>
  );
}
