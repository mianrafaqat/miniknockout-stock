import React, { useEffect, useState } from "react";
import { useShopStore } from "./hooks/useShopStore";
import ShopPicker from "./components/ShopPicker";
import HeaderNav from "./components/HeaderNav";
import StockModule from "./components/StockModule";
import SalesExpenseModule from "./components/SalesExpenseModule";
import SupplierLedgerModule from "./components/SupplierLedgerModule";

// Route lives in the URL hash (#/<shopId>/<tab>) so the browser Back button steps through screens.
const readRoute = () => {
  const [, id, tab, editId] = window.location.hash.slice(1).split("/");
  return { shopId: id || null, activeTab: ["stock", "suppliers"].includes(tab) ? tab : "sales", editId: editId || null };
};

export default function Dashboard({ user, onSignOut }) {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const onChange = () => setRoute(readRoute());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const { shopId, activeTab, editId } = route;
  const setShopId = (id) => (window.location.hash = id ? `/${id}/sales` : "/");
  const setActiveTab = (tab) => (window.location.hash = `/${shopId}/${tab}`);
  const {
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
    updateLedgerEntry,
    deleteLedgerEntry,
    renameItem,
    deleteItem,
    deleteCount,
    updateSupplier,
    renameShop,
  } = useShopStore(shopId, user.uid);
  const shop = shops.find((s) => s.id === shopId);
  // The purchase that created a stock count (new rows are linked; older ones are matched by item, date and note).
  const purchaseFor = (c) =>
    ledgerEntries.find((e) => e.type === "purchase" && (e.id === c.purchaseId || e.countId === c.id)) ||
    ledgerEntries.find(
      (e) => e.type === "purchase" && !e.countId && e.itemId === c.itemId && e.date <= c.countDate &&
        new RegExp(`^Purchased? \\+${e.quantity}\\b`).test(c.note || "")
    );
  const editPurchase = (purchase) => (window.location.hash = `/${shopId}/suppliers/${purchase.id}`);

  return (
    <div className="min-h-screen bg-[#f4faf5] text-emerald-950">
      <div className="flex items-center justify-end gap-3 px-5 pt-3 text-xs text-emerald-800/75">
        <span>{user.email}</span>
        <button type="button" onClick={onSignOut} className="font-medium text-emerald-700 hover:underline cursor-pointer">
          Sign out
        </button>
      </div>
      {shop && (
        <HeaderNav
          shopName={shop.name}
          onBack={() => setShopId(null)}
          onRename={renameShop}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />
      )}

      <main className="mx-auto max-w-5xl px-5 py-7">
        {error && (
          <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-emerald-200/85 bg-white p-8 text-center text-sm text-emerald-800/75">
            Loading shop records...
          </div>
        ) : !shop ? (
          <ShopPicker shops={shops} onAddShop={addShop} onOpen={setShopId} />
        ) : activeTab === "stock" ? (
          <StockModule
            key={shopId}
            items={items}
            counts={counts}
            onAddItem={addStockItem}
            onRecordCount={recordStockCount}
            onUpdateCount={updateStockCount}
            onRenameItem={renameItem}
            onDeleteItem={deleteItem}
            onDeleteCount={deleteCount}
            purchaseFor={purchaseFor}
            onEditPurchase={editPurchase}
          />
        ) : activeTab === "sales" ? (
          <SalesExpenseModule
            key={shopId}
            shop={shop}
            daily={daily}
            ledgerEntries={ledgerEntries}
            suppliers={suppliers}
            onSaveDay={saveDay}
            onSaveSettings={saveShopSettings}
          />
        ) : (
          <SupplierLedgerModule
            key={shopId}
            shopName={shop.name}
            editId={editId}
            items={items}
            suppliers={suppliers}
            ledgerEntries={ledgerEntries}
            onAddSupplier={addSupplier}
            onAddLedgerEntry={addLedgerEntry}
            onUpdateLedgerEntry={updateLedgerEntry}
            onDeleteLedgerEntry={deleteLedgerEntry}
            onUpdateSupplier={updateSupplier}
          />
        )}
      </main>
    </div>
  );
}
