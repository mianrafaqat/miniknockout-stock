import React, { useState, useMemo } from "react";
import EmptyState from "./EmptyState";
import AmountInput from "./AmountInput";
import { useBusy } from "../hooks/useBusy";
import { useDialog } from "./DialogProvider";
import { today } from "../lib/salesMonth";

const inputClass =
  "w-full min-w-0 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-base sm:text-sm text-emerald-950 placeholder:text-emerald-900/40 focus:border-emerald-600 focus:outline-none";
const labelClass = "block text-xs font-medium text-emerald-900 mb-1";
const cardClass = "rounded-2xl border border-emerald-200/85 bg-white p-5 shadow-2xs";
const primaryBtn =
  "rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 transition-colors cursor-pointer";

const SAVE_FAIL = "Could not save. Check your internet connection and try again.";

export default function StockModule({
  items,
  counts,
  onAddItem,
  onRecordCount,
  onUpdateCount,
  onRenameItem,
  onDeleteItem,
  onDeleteCount,
  purchaseFor,
  onEditPurchase,
}) {
  const { confirm, ask, alert } = useDialog();
  const [addBusy, runAdd] = useBusy();
  const [countBusy, runCount] = useBusy();
  const [itemName, setItemName] = useState("");

  const [selectedItemId, setSelectedItemId] = useState("");
  const [countDate, setCountDate] = useState(today);
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [itemErr, setItemErr] = useState("");
  const [countErr, setCountErr] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editQty, setEditQty] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editItem, setEditItem] = useState("");
  const [editNote, setEditNote] = useState("");
  const [filterItemId, setFilterItemId] = useState("all");

  const activeItemId = items.some((i) => i.id === selectedItemId) ? selectedItemId : items[0]?.id || "";

  const itemMap = useMemo(() => {
    const map = {};
    items.forEach((item) => {
      map[item.id] = item;
    });
    return map;
  }, [items]);

  const latestByItem = useMemo(() => {
    const map = {};
    counts.forEach((entry) => {
      if (!map[entry.itemId] || entry.countDate >= map[entry.itemId].countDate) {
        map[entry.itemId] = entry;
      }
    });
    return map;
  }, [counts]);

  const visibleCounts = useMemo(() => {
    const filtered =
      filterItemId === "all" || !itemMap[filterItemId]
        ? counts
        : counts.filter((c) => c.itemId === filterItemId);
    return [...filtered].sort((a, b) => b.countDate.localeCompare(a.countDate));
  }, [counts, filterItemId, itemMap]);

  const saveEdit = async (latest) => {
    if (editQty === "" || !editDate) return alert({ title: "Missing details", message: "Enter the count and the date." });
    try {
      await onUpdateCount(latest.id, { itemId: editItem, quantity: editQty, countDate: editDate, note: editNote });
      setEditingId(null);
    } catch {
      alert({ title: "Could not save", message: SAVE_FAIL });
    }
  };

  const nameTaken = (name, exceptId) =>
    items.some((i) => i.id !== exceptId && i.name.trim().toLowerCase() === name.trim().toLowerCase());

  const handleCreateItem = (e) => {
    e.preventDefault();
    if (!itemName.trim()) return setItemErr("Enter an item name before adding.");
    if (nameTaken(itemName)) return setItemErr(`"${itemName.trim()}" is already in your stock list.`);
    return runAdd(async () => {
      try {
        await onAddItem({ name: itemName, unit: "pcs" });
        setItemName("");
        setItemErr("");
      } catch {
        setItemErr(SAVE_FAIL);
      }
    });
  };

  const renameItem = async (item) => {
    const v = await ask({ title: "Rename item", fields: [{ label: "Item name", value: item.name }], confirmText: "Rename" });
    const name = v?.[0].trim();
    if (!name || name === item.name) return;
    if (nameTaken(name, item.id)) return alert({ title: "Name already used", message: `"${name}" is already in your stock list.` });
    try {
      await onRenameItem(item.id, name);
    } catch {
      alert({ title: "Could not save", message: SAVE_FAIL });
    }
  };

  const deleteItem = async (item) => {
    if (!(await confirm({ title: `Delete "${item.name}"?`, message: "This cannot be undone.", confirmText: "Delete", danger: true }))) return;
    try {
      await onDeleteItem(item.id);
    } catch (err) {
      alert({
        title: err.message === "in-use" ? "Can't delete this item" : "Could not delete",
        message:
          err.message === "in-use"
            ? `"${item.name}" has stock counts or purchases, so it can't be deleted. Rename it instead.`
            : SAVE_FAIL,
      });
    }
  };

  const deleteCount = async (entry) => {
    if (!(await confirm({ title: "Delete this count?", message: `${entry.quantity} pcs counted on ${entry.countDate}.`, confirmText: "Delete", danger: true }))) return;
    try {
      await onDeleteCount(entry.id);
    } catch {
      alert({ title: "Could not delete", message: SAVE_FAIL });
    }
  };

  const handleSaveCount = (e) => {
    e.preventDefault();
    if (items.length === 0)
      return setCountErr("You have no stock items yet. Add an item in \"Add Stock Item\" first, then record its count.");
    if (!countDate) return setCountErr("Choose the count date.");
    if (quantity === "" || Number.isNaN(Number(quantity)) || Number(quantity) < 0)
      return setCountErr("Enter the counted quantity (0 or more).");
    return runCount(async () => {
      try {
        await onRecordCount({ itemId: activeItemId, countDate, quantity, note });
        setQuantity("");
        setNote("");
        setCountErr("");
      } catch {
        setCountErr(SAVE_FAIL);
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={handleCreateItem} className={cardClass}>
          <h2 className="text-base font-semibold text-emerald-950">Add Stock Item</h2>
          <p className="mt-0.5 text-xs text-emerald-800/75">
            Add garment items you sell in your shop.
          </p>

          <div className="mt-4 space-y-3.5">
            <div>
              <label className={labelClass} htmlFor="item-name">
                Item Name
              </label>
              <input
                id="item-name"
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Kids T-Shirt"
                className={inputClass}
              />
            </div>

            {itemErr && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {itemErr}
              </p>
            )}
            <button type="submit" disabled={addBusy} className={`${primaryBtn} disabled:opacity-60`}>
              {addBusy ? "Saving..." : "Add Item"}
            </button>
          </div>
        </form>

        <form onSubmit={handleSaveCount} className={cardClass}>
          <h2 className="text-base font-semibold text-emerald-950">Record Stock Count</h2>
          <p className="mt-0.5 text-xs text-emerald-800/75">
            Enter physical piece count on any count date (e.g. 2026-12-01 or 2026-12-15).
          </p>

          {items.length === 0 && (
            <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              No stock items yet. Add an item in "Add Stock Item" first, then you can record counts.
            </p>
          )}

          <div className="mt-4 space-y-3.5">
            <div>
              <label className={labelClass} htmlFor="count-item">
                Stock Item
              </label>
              <select
                id="count-item"
                value={activeItemId}
                onChange={(e) => setSelectedItemId(e.target.value)}
                className={inputClass}
                disabled={items.length === 0}
              >
                {items.length === 0 ? (
                  <option value="">Add an item first</option>
                ) : (
                  items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass} htmlFor="count-date">
                  Count Date
                </label>
                <input
                  id="count-date"
                  type="date"
                  value={countDate}
                  onChange={(e) => setCountDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="count-qty">
                  Quantity (pcs)
                </label>
                <AmountInput integer
                  id="count-qty"
                  value={quantity}
                  onChange={setQuantity}
                  placeholder="e.g. 60"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className={labelClass} htmlFor="count-note">
                Note (Optional)
              </label>
              <input
                id="count-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Bi-weekly count"
                className={inputClass}
              />
            </div>

            {countErr && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {countErr}
              </p>
            )}
            <button type="submit" disabled={countBusy} className={`${primaryBtn} disabled:opacity-60`}>
              {countBusy ? "Saving..." : "Save Count"}
            </button>
          </div>
        </form>
      </div>

      <section className={cardClass}>
        <h2 className="text-base font-semibold text-emerald-950">Latest Count by Item</h2>
        <p className="mt-0.5 text-xs text-emerald-800/75">
          Most recent physical count recorded for each item.
        </p>

        <div className="mt-4">
          {items.length === 0 ? (
            <EmptyState
              title="No stock items yet"
              message="Add items like T-shirts or tracksuits above to start counting stock."
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => {
                const latest = latestByItem[item.id];
                const linked = latest ? purchaseFor(latest) : undefined;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-emerald-950">{item.name}</p>
                      </div>
                      {!(editingId === item.id && latest && !linked) && (
                        <button
                          type="button"
                          disabled={!latest}
                          title={linked ? "Edit the purchase" : latest ? "Edit count" : ""}
                          onClick={() => {
                            if (linked) return onEditPurchase(linked);
                            setEditingId(item.id);
                            setEditQty(String(latest.quantity));
                            setEditDate(latest.countDate);
                            setEditItem(latest.itemId);
                            setEditNote(latest.note || "");
                          }}
                          className="rounded-lg bg-emerald-100 px-2.5 py-1 text-sm font-semibold text-emerald-900 enabled:cursor-pointer enabled:hover:bg-emerald-200"
                        >
                          {latest ? `${latest.quantity} ${item.unit} ✎` : "—"}
                        </button>
                      )}
                    </div>
                    {linked && (
                      <p className="mt-2 text-xs text-emerald-900/70">
                        From a purchase. Tap the count to edit the purchase (item, pcs, bill, payment, date).
                      </p>
                    )}
                    {editingId === item.id && latest && !linked && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          saveEdit(latest);
                        }}
                        className="mt-3 space-y-3 rounded-xl border border-emerald-200 bg-white p-3"
                      >
                        <div>
                          <label className={labelClass} htmlFor={`edit-item-${item.id}`}>Item</label>
                          <select id={`edit-item-${item.id}`} value={editItem} onChange={(e) => setEditItem(e.target.value)} className={inputClass}>
                            {items.map((it) => (
                              <option key={it.id} value={it.id}>{it.name}</option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className={labelClass} htmlFor={`edit-qty-${item.id}`}>Quantity (pcs)</label>
                            <AmountInput integer id={`edit-qty-${item.id}`} autoFocus value={editQty} onChange={setEditQty} className={inputClass} />
                          </div>
                          <div>
                            <label className={labelClass} htmlFor={`edit-date-${item.id}`}>Count Date</label>
                            <input id={`edit-date-${item.id}`} type="date" required value={editDate} onChange={(e) => setEditDate(e.target.value)} className={inputClass} />
                          </div>
                        </div>
                        <div>
                          <label className={labelClass} htmlFor={`edit-note-${item.id}`}>Note</label>
                          <input id={`edit-note-${item.id}`} type="text" value={editNote} onChange={(e) => setEditNote(e.target.value)} className={inputClass} />
                        </div>
                        <div className="flex gap-2">
                          <button type="submit" className={primaryBtn}>Save</button>
                          <button type="button" onClick={() => setEditingId(null)} className="rounded-xl border border-emerald-300 px-4 py-2.5 text-sm font-medium text-emerald-900 hover:bg-emerald-50 cursor-pointer">Cancel</button>
                        </div>
                      </form>
                    )}
                    <p className="mt-3 text-xs text-emerald-900/65">
                      {latest ? `Last counted: ${latest.countDate}` : "Not counted yet"}
                    </p>
                    <div className="mt-2 flex gap-4 text-xs">
                      <button type="button" onClick={() => renameItem(item)} className="font-medium text-emerald-700 hover:underline cursor-pointer">Rename</button>
                      <button type="button" onClick={() => deleteItem(item)} className="font-medium text-red-700 hover:underline cursor-pointer">Delete</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-emerald-950">Count History</h2>
            <p className="mt-0.5 text-xs text-emerald-800/75">
              All periodic stock counts by date.
            </p>
          </div>

          <select
            aria-label="Filter count history by item"
            value={filterItemId}
            onChange={(e) => setFilterItemId(e.target.value)}
            className="rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-1.5 text-xs font-medium text-emerald-950 focus:border-emerald-600 focus:outline-none"
          >
            <option value="all">All Items</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          {visibleCounts.length === 0 ? (
            <EmptyState
              title="No stock counts recorded yet"
              message="Save a count on any date above to see your history."
            />
          ) : (
<>
            <ul className="divide-y divide-emerald-100 sm:hidden">
              {visibleCounts.map((entry) => {
                const item = itemMap[entry.itemId];
                const linkedPurchase = purchaseFor(entry);
                return (
                  <li key={entry.id} className="py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-emerald-900/65">{entry.countDate}</p>
                        <p className="mt-0.5 text-sm font-medium text-emerald-950">{item ? item.name : "Unknown Item"}</p>
                        {entry.note && <p className="mt-0.5 break-words text-xs text-emerald-900/70">{entry.note}</p>}
                      </div>
                      <p className="shrink-0 text-sm font-bold text-emerald-800">{entry.quantity} {item?.unit || "pcs"}</p>
                    </div>
                    <div className="mt-1.5 text-xs">
                      {linkedPurchase ? (
                        <button type="button" onClick={() => onEditPurchase(linkedPurchase)} className="font-medium text-emerald-700 hover:underline cursor-pointer">Edit purchase</button>
                      ) : entry.purchaseId || /^Purchase/.test(entry.note || "") ? (
                        <span className="text-emerald-900/50">From purchase</span>
                      ) : (
                        <button type="button" onClick={() => deleteCount(entry)} className="font-medium text-red-700 hover:underline cursor-pointer">Delete</button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
                        <table className="hidden w-full text-left border-collapse sm:table">
              <thead>
                <tr className="border-b border-emerald-200 text-xs font-medium text-emerald-900/75">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 px-4">Item</th>
                  <th className="py-2.5 px-4 text-right">Count</th>
                  <th className="py-2.5 pl-4">Note</th>
                  <th className="py-2.5 pl-4 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100 text-sm">
                {visibleCounts.map((entry) => {
                  const item = itemMap[entry.itemId];
                  return (
                    <tr key={entry.id} className="hover:bg-emerald-50/50">
                      <td className="py-3 pr-4 whitespace-nowrap text-emerald-950">
                        {entry.countDate}
                      </td>
                      <td className="py-3 px-4 font-medium text-emerald-950">
                        {item ? item.name : "Unknown Item"}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-emerald-800">
                        {entry.quantity} {item?.unit || "pcs"}
                      </td>
                      <td className="py-3 pl-4 text-xs text-emerald-900/70">
                        {entry.note || "—"}
                      </td>
                      <td className="py-3 pl-4 text-right whitespace-nowrap text-xs">
                        {purchaseFor(entry) ? (
                          <button type="button" onClick={() => onEditPurchase(purchaseFor(entry))} className="font-medium text-emerald-700 hover:underline cursor-pointer">Edit purchase</button>
                        ) : entry.purchaseId || /^Purchase/.test(entry.note || "") ? (
                          <span className="text-emerald-900/50" title="Created by a purchase.">From purchase</span>
                        ) : (
                          <button type="button" onClick={() => deleteCount(entry)} className="font-medium text-red-700 hover:underline cursor-pointer">Delete</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
