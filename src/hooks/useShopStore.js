import { useEffect, useState, useCallback, useMemo } from "react";
import {
  collection,
  addDoc,
  updateDoc,
  setDoc,
  doc,
  writeBatch,
  onSnapshot,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase/config";

const created = (r) => r.createdAt?.toMillis?.() ?? Infinity; // pending server timestamps sort last
const byCreated = (a, b) => created(a) - created(b);
const byDate = (key) => (a, b) => String(a[key]).localeCompare(String(b[key])) || byCreated(a, b);

export function useShopStore(shopId, uid) {
  const [rawItems, setItems] = useState([]);
  const [rawCounts, setCounts] = useState([]);
  const [rawSuppliers, setSuppliers] = useState([]);
  const [rawLedgerEntries, setLedgerEntries] = useState([]);
  const [rawDaily, setDaily] = useState([]);
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const mine = (rows) => rows.filter((r) => r.shopId === shopId);
  /* eslint-disable react-hooks/exhaustive-deps */
  const items = useMemo(() => mine(rawItems).sort(byCreated), [rawItems, shopId]);
  const counts = useMemo(() => mine(rawCounts).sort(byDate("countDate")), [rawCounts, shopId]);
  const suppliers = useMemo(() => mine(rawSuppliers).sort(byCreated), [rawSuppliers, shopId]);
  const daily = useMemo(() => mine(rawDaily), [rawDaily, shopId]);
  const ledgerEntries = useMemo(() => mine(rawLedgerEntries).sort(byDate("date")), [rawLedgerEntries, shopId]);
  /* eslint-enable react-hooks/exhaustive-deps */

  useEffect(() => {
    const handleSnapshotError = (err) => {
      console.error("Firestore error:", err);
      setError("Unable to sync with Firebase. Check your config and Firestore rules.");
      setLoading(false);
    };

    const unsubShops = onSnapshot(
      query(collection(db, "shops"), where("ownerId", "==", uid)),
      (snap) => setShops(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(byCreated)),
      handleSnapshotError
    );

    const unsubItems = onSnapshot(
      query(collection(db, "stock_items"), where("ownerId", "==", uid)),
      (snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      handleSnapshotError
    );

    const unsubCounts = onSnapshot(
      query(collection(db, "stock_counts"), where("ownerId", "==", uid)),
      (snap) => setCounts(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      handleSnapshotError
    );

    const unsubSuppliers = onSnapshot(
      query(collection(db, "suppliers"), where("ownerId", "==", uid)),
      (snap) => setSuppliers(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      handleSnapshotError
    );

    const unsubDaily = onSnapshot(
      query(collection(db, "daily_sales"), where("ownerId", "==", uid)),
      (snap) => setDaily(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      handleSnapshotError
    );

    const unsubLedger = onSnapshot(
      query(collection(db, "supplier_ledger"), where("ownerId", "==", uid)),
      (snap) => {
        setLedgerEntries(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      handleSnapshotError
    );

    return () => {
      unsubShops();
      unsubItems();
      unsubCounts();
      unsubSuppliers();
      unsubDaily();
      unsubLedger();
    };
  }, [uid]);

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

  const updateStockCount = useCallback(async (countId, quantity, countDate) => {
    if (!countId || !countDate || quantity === "" || Number.isNaN(Number(quantity))) return;
    await updateDoc(doc(db, "stock_counts", countId), { quantity: Number(quantity), countDate });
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
        date: new Date().toISOString().slice(0, 10),
        type: "opening",
        description: "Opening balance",
        credit: opening,
        debit: 0,
        createdAt: serverTimestamp(),
      });
    }
  }, [shopId, uid]);

  const addLedgerEntry = useCallback(
    async ({ supplierId, date, entryKind, description, billAmount, paidAmount, itemId, quantity }) => {
      if (!supplierId || !date) return;
      const bill = Math.max(0, Number(billAmount) || 0);
      const paid = Math.max(0, Number(paidAmount) || 0);
      const qty = Math.max(0, Number(quantity) || 0);
      const batch = writeBatch(db); // ledger rows + stock count succeed or fail together
      const ledger = collection(db, "supplier_ledger");

      if (entryKind === "purchase" && bill > 0 && itemId && qty > 0) {
        const item = items.find((i) => i.id === itemId);
        batch.set(doc(ledger), {
          shopId,
          ownerId: uid,
          supplierId,
          date,
          type: "purchase",
          itemId,
          quantity: qty,
          description: description.trim() || `${qty} ${item?.unit || "pcs"} ${item?.name || ""}`.trim(),
          credit: bill,
          debit: 0,
          createdAt: serverTimestamp(),
        });
        if (paid > 0) {
          batch.set(doc(ledger), {
            shopId,
            ownerId: uid,
            supplierId,
            date,
            type: "payment",
            description: "Paid against purchase",
            credit: 0,
            debit: paid,
            createdAt: serverTimestamp(),
          });
        }
        // Stock sync: new count = latest count + purchased qty.
        // shortcut: counts are absolute snapshots, so a purchase made after the last count but before a later physical count is not reconciled; revisit if you want a movements-based stock.
        const latest = counts
          .filter((c) => c.itemId === itemId)
          .reduce((best, c) => (!best || c.countDate >= best.countDate ? c : best), null);
        batch.set(doc(collection(db, "stock_counts")), {
          shopId,
          ownerId: uid,
          itemId,
          countDate: latest && latest.countDate > date ? latest.countDate : date,
          quantity: (latest?.quantity || 0) + qty,
          note: `Purchase +${qty} from ${suppliers.find((x) => x.id === supplierId)?.name || "supplier"}`,
          createdAt: serverTimestamp(),
        });
      } else if (entryKind === "payment" && paid > 0) {
        batch.set(doc(ledger), {
          shopId,
          ownerId: uid,
          supplierId,
          date,
          type: "payment",
          description: description.trim() || "Payment to supplier",
          credit: 0,
          debit: paid,
          createdAt: serverTimestamp(),
        });
      } else return;
      await batch.commit();
    },
    [shopId, uid, items, counts, suppliers]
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
    async ({ dailyRent, monthlySalary }) => {
      if (!shopId) return;
      await updateDoc(doc(db, "shops", shopId), {
        dailyRent: Math.max(0, Number(dailyRent) || 0),
        monthlySalary: Math.max(0, Number(monthlySalary) || 0),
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
    loading,
    error,
    addStockItem,
    recordStockCount,
    updateStockCount,
    addSupplier,
    addLedgerEntry,
  };
}
