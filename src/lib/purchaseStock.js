const created = (r) => r.createdAt?.toMillis?.() ?? Infinity;

export const isPurchaseCount = (c) => !!c.purchaseId || /^Purchase/.test(c.note || "");

// The stock count a purchase created: linked by countId, or (older rows) matched by item, date and note.
export const findCountFor = (work, row) =>
  work.find((c) => !c._del && c.id === row.countId) ||
  (row.countId
    ? undefined
    : work.find(
        (c) => !c._del && c.itemId === row.itemId && c.countDate >= row.date &&
          new RegExp(`^Purchased? \\+${row.quantity}\\b`).test(c.note || "")
      ));

// Undo the stock a purchase added: delete its count and lower later purchase-made counts,
// stopping at the next physical count (a physical count is the truth, so it is never shifted).
// Mutates `work` and returns the Firestore ops to apply.
export function reversePurchase(work, row) {
  const c = findCountFor(work, row);
  if (!c) return [];
  const qty = Number(row.quantity) || 0;
  const ops = [];
  const chain = work
    .filter((x) => !x._del && x.itemId === c.itemId)
    .sort((a, b) => String(a.countDate).localeCompare(String(b.countDate)) || created(a) - created(b));
  for (let k = chain.findIndex((x) => x.id === c.id) + 1; k < chain.length; k++) {
    if (!isPurchaseCount(chain[k])) break;
    chain[k].quantity = Math.max(0, chain[k].quantity - qty);
    ops.push({ type: "update", id: chain[k].id, quantity: chain[k].quantity });
  }
  c._del = true;
  ops.push({ type: "delete", id: c.id });
  return ops;
}
