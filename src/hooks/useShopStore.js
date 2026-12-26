import { useEffect, useState, useCallback, useMemo } from "react";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  doc,
  writeBatch,
  onSnapshot,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase/config";
import { reversePurchase } from "../lib/purchaseStock";
import { today } from "../lib/salesMonth";

const created = (r) => r.createdAt?.toMillis?.() ?? Infinity; // pending server timestamps sort last
const byCreated = (a, b) => created(a) - created(b);
// Same date: bills (credit) before payments (debit), so the running balance never dips below the bill's own payment.
const byLedger = (a, b) =>
  String(a.date).localeCompare(String(b.date)) || (Number(b.credit) > 0) - (Number(a.credit) > 0) || byCreated(a, b);
const byDate = (key) => (a, b) => String(a[key]).localeCompare(String(b[key])) || byCreated(a, b);

export function useShopStore(shopId, uid) {
  const [rawItems, setItems] = useState([]);
  const [rawCounts, setCounts] = useState([]);
  const [rawSuppliers, setSuppliers] = useState([]);
  const [rawLedgerEntries, setLedgerEntries] = useState([]);
  const [rawDaily, setDaily] = useState([]);
  const [shops, setShops] = useState([]);
  const [shopsReady, setShopsReady] = useState(false);
  const [loaded, setLoaded] = useState({}); // `${shopId}:${collection}` -> true once its first snapshot arrived
  const [error, setError] = useState("");

  const mine = (rows) => rows.filter((r) => r.shopId === shopId);
  /* eslint-disable react-hooks/exhaustive-deps */
  const items = useMemo(() => mine(rawItems).sort(byCreated), [rawItems, shopId]);
  const counts = useMemo(() => mine(rawCounts).sort(byDate("countDate")), [rawCounts, shopId]);
  const suppliers = useMemo(() => mine(rawSuppliers).sort(byCreated), [rawSuppliers, shopId]);
  const daily = useMemo(() => mine(rawDaily), [rawDaily, shopId]);
  const ledgerEntries = useMemo(() => mine(rawLedgerEntries).sort(byLedger), [rawLedgerEntries, shopId]);
  /* eslint-enable react-hooks/exhaustive-deps */

  const COLLECTIONS = ["stock_items", "stock_counts", "suppliers", "supplier_ledger", "daily_sales"];
  // The shop screen is ready once every one of its collections has delivered its first (cached or live) snapshot.
  const shopReady = !shopId || COLLECTIONS.every((c) => loaded[`${shopId}:${c}`]);

  const handleSnapshotError = (err) => {
    console.error("Firestore error:", err);
    setError("Unable to sync with Firebase. Check your config and Firestore rules.");
    setShopsReady(true);
    setLoaded((l) => ({ ...l, ...Object.fromEntries(COLLECTIONS.map((c) => [`${shopId}:${c}`, true])) }));
  };

  // Signed out / different user: forget everything loaded for the previous one.
  useEffect(() => {
    setLoaded({});
    [setItems, setCounts, setSuppliers, setLedgerEntries, setDaily].forEach((f) => f([]));
  }, [uid]);

  // Your shops: always on (small, and it is what the home screen shows).
  useEffect(() => {
    setShopsReady(false);
    setShops([]);
    if (!uid) return;
    return onSnapshot(
      query(collection(db, "shops"), where("ownerId", "==", uid)),
      (snap) => {
        setShops(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byCreated));
        setShopsReady(true);
      },
      handleSnapshotError
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  // Everything inside a shop: only the open shop's rows are fetched, so each screen loads less data.
  useEffect(() => {
    if (!uid || !shopId) return;
    const setters = {
      stock_items: setItems,
      stock_counts: setCounts,
      suppliers: setSuppliers,
      supplier_ledger: setLedgerEntries,
      daily_sales: setDaily,
    };
    const unsubs = COLLECTIONS.map((c) =>
      onSnapshot(
        query(collection(db, c), where("ownerId", "==", uid), where("shopId", "==", shopId)),
        (snap) => {
          setters[c](snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          setLoaded((l) => (l[`${shopId}:${c}`] ? l : { ...l, [`${shopId}:${c}`]: true }));
        },
        handleSnapshotError
      )
    );
    return () => {
      unsubs.forEach((u) => u());
      // Leaving a shop: its rows get replaced by the next shop's, so it must load again when reopened.
      setLoaded((l) => {
        const n = { ...l };
        COLLECTIONS.forEach((c) => delete n[`${shopId}:${c}`]);
        return n;
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, shopId]);

  const addStockItem = useCallback(async ({ name, unit }) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    await addDoc(collection(db, "stock_items"), {
      shopId,
      ownerId: uid,
      name: trimmed,
      unit: unit || "pcs",
      createdAt: serverTimestamp(),
    });
  }, [shopId, uid]);

  const recordStockCount = useCallback(async ({ itemId, countDate, quantity, note }) => {
    if (!itemId || !countDate || quantity === "" || Number.isNaN(Number(quantity))) return;
    await addDoc(collection(db, "stock_counts"), {
      shopId,
      ownerId: uid,
      itemId,
      countDate,
      quantity: Number(quantity),
      note: note.trim(),
      createdAt: serverTimestamp(),
    });
  }, [shopId, uid]);

  // Physical counts only; counts made by a purchase are edited through the purchase (Supplier Ledger).
  const updateStockCount = useCallback(async (countId, { itemId, quantity, countDate, note }) => {
    if (!countId || !itemId || !countDate || quantity === "" || Number.isNaN(Number(quantity))) return;
    await updateDoc(doc(db, "stock_counts", countId), {
      itemId,
      quantity: Math.max(0, Number(quantity)),
      countDate,
      note: (note || "").trim(),
    });
  }, []);

  const addSupplier = useCallback(async ({ name, phone, openingBalance }) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const opening = Math.max(0, Number(openingBalance) || 0);
    const docRef = await addDoc(collection(db, "suppliers"), {
      shopId,
      ownerId: uid,
      name: trimmed,
      phone: phone.trim(),
      openingBalance: opening,
      createdAt: serverTimestamp(),
    });

    if (opening > 0) {
      await addDoc(collection(db, "supplier_ledger"), {
        shopId,
        ownerId: uid,
        supplierId: docRef.id,
        date: today(),
        type: "opening",
        description: "Opening balance",
        credit: opening,
        debit: 0,
        createdAt: serverTimestamp(),
      });
    }
  }, [shopId, uid]);

  const renameItem = useCallback((id, name) => updateDoc(doc(db, "stock_items", id), { name: name.trim() }), []);
  const deleteSupplier = useCallback(
    async (id) => {
      const rows = ledgerEntries.filter((e) => e.supplierId === id);
      // Purchases and payments are history (and stock depends on them); only the opening-balance row goes with the supplier.
      if (rows.some((e) => e.type !== "opening")) throw new Error("in-use");
      const batch = writeBatch(db);
      rows.forEach((e) => batch.delete(doc(db, "supplier_ledger", e.id)));
      batch.delete(doc(db, "suppliers", id));
      await batch.commit();
    },
    [ledgerEntries]
  );

  const deleteItem = useCallback(
    async (id) => {
      // An item with counts or purchases is history; deleting it would orphan those rows.
      if (counts.some((c) => c.itemId === id) || ledgerEntries.some((e) => e.itemId === id)) throw new Error("in-use");
      await deleteDoc(doc(db, "stock_items", id));
    },
    [counts, ledgerEntries]
  );
  const deleteCount = useCallback((id) => deleteDoc(doc(db, "stock_counts", id)), []);
  const updateSupplier = useCallback(
    (id, { name, phone }) => updateDoc(doc(db, "suppliers", id), { name: name.trim(), phone: (phone || "").trim() }),
    []
  );
  const renameShop = useCallback((name) => updateDoc(doc(db, "shops", shopId), { name: name.trim() }), [shopId]);

  // ---- Purchase <-> stock linkage -------------------------------------------------------------
  // A purchase writes: 1 purchase ledger row (countId -> the stock count it created),
  // an optional "paid now" payment row (purchaseId -> the purchase) and 1 stock count (purchaseId).
  // Edits/deletes reverse those, then (for edits) re-apply, all in ONE batch on a local copy of counts.
  const ledgerCol = collection(db, "supplier_ledger");
  const stamp = { shopId, ownerId: uid };
  const supplierName = (id) => suppliers.find((x) => x.id === id)?.name || "supplier";

  const linkedPayments = (row) => {
    const linked = ledgerEntries.filter((e) => e.purchaseId === row.id);
    if (linked.length) return linked;
    const legacy = ledgerEntries.find(
      (e) => !e.purchaseId && e.type === "payment" && e.supplierId === row.supplierId &&
        e.date === row.date && e.description === "Paid against purchase"
    );
    return legacy ? [legacy] : [];
  };

  const planReverse = (work, batch, row) =>
    reversePurchase(work, row).forEach((op) =>
      op.type === "delete"
        ? batch.delete(doc(db, "stock_counts", op.id))
        : batch.update(doc(db, "stock_counts", op.id), { quantity: op.quantity })
    );

  const planPurchase = (work, batch, { supplierId, date, description, bill, paid, itemId, qty }) => {
    const item = items.find((i) => i.id === itemId);
    const purchaseRef = doc(ledgerCol);
    const countRef = doc(collection(db, "stock_counts"));
    batch.set(purchaseRef, {
      ...stamp, supplierId, date, type: "purchase", itemId, quantity: qty, countId: countRef.id,
      description: description.trim() || `${qty} ${item?.unit || "pcs"} ${item?.name || ""}`.trim(),
      credit: bill, debit: 0, createdAt: serverTimestamp(),
    });
    if (paid > 0) {
      batch.set(doc(ledgerCol), {
        ...stamp, supplierId, date, type: "payment", purchaseId: purchaseRef.id,
        description: "Paid against purchase", credit: 0, debit: paid, createdAt: serverTimestamp(),
      });
    }
    // Stock sync: new count = latest count + purchased qty.
    // shortcut: counts are absolute snapshots; a physical count taken after a purchase overrides it. Move to a movements-based stock if that matters.
    const latest = work
      .filter((c) => !c._del && c.itemId === itemId)
      .reduce((best, c) => (!best || c.countDate >= best.countDate ? c : best), null);
    batch.set(countRef, {
      ...stamp, itemId, purchaseId: purchaseRef.id,
      countDate: latest && latest.countDate > date ? latest.countDate : date,
      quantity: (latest?.quantity || 0) + qty,
      note: `Purchase +${qty} from ${supplierName(supplierId)}`,
      createdAt: serverTimestamp(),
    });
  };

  const parseEntry = (a) => ({
    supplierId: a.supplierId,
    date: a.date,
    description: a.description || "",
    bill: Math.max(0, Number(a.billAmount) || 0),
    paid: Math.max(0, Number(a.paidAmount) || 0),
    itemId: a.itemId,
    qty: Math.max(0, Number(a.quantity) || 0),
    kind: a.entryKind,
  });
  const paymentDoc = (e) => ({
    ...stamp, supplierId: e.supplierId, date: e.date, type: "payment",
    description: e.description.trim() || "Payment to supplier", credit: 0, debit: e.paid,
  });

  const addLedgerEntry = useCallback(
    async (args) => {
      const e = parseEntry(args);
      if (!e.supplierId || !e.date) return;
      const batch = writeBatch(db); // ledger rows + stock count succeed or fail together
      if (e.kind === "purchase" && e.bill > 0 && e.itemId && e.qty > 0) {
        planPurchase(counts.map((c) => ({ ...c })), batch, e);
      } else if (e.kind === "payment" && e.paid > 0) {
        batch.set(doc(ledgerCol), { ...paymentDoc(e), createdAt: serverTimestamp() });
      } else return;
      await batch.commit();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shopId, uid, items, counts, suppliers]
  );

  const updateLedgerEntry = useCallback(
    async (entryId, args) => {
      const row = ledgerEntries.find((x) => x.id === entryId);
      const e = parseEntry(args);
      if (!row || !e.supplierId || !e.date) return;
      const batch = writeBatch(db);
      if (row.type === "purchase") {
        if (!(e.bill > 0 && e.itemId && e.qty > 0)) return;
        const work = counts.map((c) => ({ ...c }));
        planReverse(work, batch, row);
        linkedPayments(row).forEach((p) => batch.delete(doc(db, "supplier_ledger", p.id)));
        batch.delete(doc(db, "supplier_ledger", row.id));
        planPurchase(work, batch, e);
      } else if (row.type === "payment" && e.paid > 0) {
        const { createdAt, ...fields } = paymentDoc(e); // keep the original createdAt
        void createdAt;
        batch.update(doc(db, "supplier_ledger", row.id), fields);
      } else return;
      await batch.commit();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shopId, uid, items, counts, suppliers, ledgerEntries]
  );

  const deleteLedgerEntry = useCallback(
    async (entryId) => {
      const row = ledgerEntries.find((x) => x.id === entryId);
      if (!row || row.type === "opening") return;
      const batch = writeBatch(db);
      if (row.type === "purchase") {
        planReverse(counts.map((c) => ({ ...c })), batch, row);
        linkedPayments(row).forEach((p) => batch.delete(doc(db, "supplier_ledger", p.id)));
      }
      batch.delete(doc(db, "supplier_ledger", row.id));
      await batch.commit();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [counts, ledgerEntries]
  );

  // One document per shop+day (deterministic id), so re-saving a day never creates duplicates.
  const saveDay = useCallback(
    async ({ date, sales, otherExpense, notes }) => {
      if (!shopId || !date) return;
      await setDoc(
        doc(db, "daily_sales", `${shopId}_${date}`),
        {
          shopId,
          ownerId: uid,
          date,
          sales: Math.max(0, Number(sales) || 0),
          otherExpense: Math.max(0, Number(otherExpense) || 0),
          notes: (notes || "").trim(),
        },
        { merge: true }
      );
    },
    [shopId, uid]
  );

  const saveShopSettings = useCallback(
    async ({ dailyRent, monthlySalary, otherMonthly }) => {
      if (!shopId) return;
      await updateDoc(doc(db, "shops", shopId), {
        dailyRent: Math.max(0, Number(dailyRent) || 0),
        monthlySalary: Math.max(0, Number(monthlySalary) || 0),
        otherMonthly: Math.max(0, Number(otherMonthly) || 0),
      });
    },
    [shopId]
  );

  const addShop = useCallback(
    async (name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      await addDoc(collection(db, "shops"), { name: trimmed, ownerId: uid, createdAt: serverTimestamp() });
    },
    [uid]
  );

  return {
    shops,
    addShop,
    daily,
    saveDay,
    saveShopSettings,
    items,
    counts,
    suppliers,
    ledgerEntries,
    shopsReady,
    shopReady,
    error,
    addStockItem,
    recordStockCount,
    updateStockCount,
    addSupplier,
    addLedgerEntry,
    updateLedgerEntry,
    deleteLedgerEntry,
    renameItem,
    deleteItem,
    deleteSupplier,
    deleteCount,
    updateSupplier,
    renameShop,
  };
}
