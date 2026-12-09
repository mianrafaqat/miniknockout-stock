import React, { useState, useMemo } from "react";
import EmptyState from "./EmptyState";
import AmountInput from "./AmountInput";

const inputClass =
  "w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-sm text-emerald-950 placeholder:text-emerald-900/40 focus:border-emerald-600 focus:outline-none";
const labelClass = "block text-xs font-medium text-emerald-900 mb-1";
const cardClass = "rounded-2xl border border-emerald-200/85 bg-white p-5 shadow-2xs";
const primaryBtn =
  "rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 transition-colors cursor-pointer";

export default function StockModule({ items, counts, onAddItem, onRecordCount, onUpdateCount }) {
  const [itemName, setItemName] = useState("");

  const [selectedItemId, setSelectedItemId] = useState("");
  const [countDate, setCountDate] = useState("2026-12-01");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [itemErr, setItemErr] = useState("");
  const [countErr, setCountErr] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editQty, setEditQty] = useState("");
  const [editDate, setEditDate] = useState("");
  const [filterItemId, setFilterItemId] = useState("all");

  const activeItemId = selectedItemId || items[0]?.id || "";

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
      filterItemId === "all"
        ? counts
        : counts.filter((c) => c.itemId === filterItemId);
    return [...filtered].sort((a, b) => b.countDate.localeCompare(a.countDate));
  }, [counts, filterItemId]);

  const saveEdit = async (latest) => {
    await onUpdateCount(latest.id, editQty, editDate);
    setEditingId(null);
  };

  const SAVE_FAIL = "Could not save. Check your internet connection and try again.";

  const handleCreateItem = async (e) => {
    e.preventDefault();
    if (!itemName.trim()) return setItemErr("Enter an item name before adding.");
    try {
      await onAddItem({ name: itemName, unit: "pcs" });
      setItemName("");
      setItemErr("");
    } catch {
      setItemErr(SAVE_FAIL);
    }
  };

  const handleSaveCount = async (e) => {
    e.preventDefault();
    if (items.length === 0)
      return setCountErr("You have no stock items yet. Add an item in \"Add Stock Item\" first, then record its count.");
    if (!countDate) return setCountErr("Choose the count date.");
    if (quantity === "" || Number.isNaN(Number(quantity)) || Number(quantity) < 0)
      return setCountErr("Enter the counted quantity (0 or more).");
    try {
      await onRecordCount({ itemId: activeItemId, countDate, quantity, note });
      setQuantity("");
      setNote("");
      setCountErr("");
    } catch {
      setCountErr(SAVE_FAIL);
    }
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
            <button type="submit" className={primaryBtn}>
              Add Item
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
            <button type="submit" className={primaryBtn}>
              Save Count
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
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-emerald-950">{item.name}</p>
                      </div>
                      {editingId === item.id && latest ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            saveEdit(latest);
                          }}
                          className="flex flex-wrap items-center justify-end gap-1.5"
                        >
                          <AmountInput integer
                            autoFocus
                            value={editQty}
                            onChange={setEditQty}
                            aria-label={`New count for ${item.name}`}
                            className="w-20 rounded-lg border border-emerald-300 px-2 py-1 text-sm"
                          />
                          <input
                            type="date"
                            required
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            aria-label={`Count date for ${item.name}`}
                            className="rounded-lg border border-emerald-300 px-2 py-1 text-sm"
                          />
                          <button type="submit" className="text-xs font-medium text-emerald-700 cursor-pointer">Save</button>
                          <button type="button" onClick={() => setEditingId(null)} className="text-xs text-emerald-900/60 cursor-pointer">Cancel</button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          disabled={!latest}
                          title={latest ? "Edit count" : ""}
                          onClick={() => {
                            setEditingId(item.id);
                            setEditQty(String(latest.quantity));
                            setEditDate(latest.countDate);
                          }}
                          className="rounded-lg bg-emerald-100 px-2.5 py-1 text-sm font-semibold text-emerald-900 enabled:cursor-pointer enabled:hover:bg-emerald-200"
                        >
                          {latest ? `${latest.quantity} ${item.unit} ✎` : "—"}
                        </button>
                      )}
                    </div>
                    <p className="mt-3 text-xs text-emerald-900/65">
                      {latest ? `Last counted: ${latest.countDate}` : "Not counted yet"}
                    </p>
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
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-emerald-200 text-xs font-medium text-emerald-900/75">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 px-4">Item</th>
                  <th className="py-2.5 px-4 text-right">Count</th>
                  <th className="py-2.5 pl-4">Note</th>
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
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
