import React from "react";
import Skeleton from "./components/Skeleton";
import ShopPicker from "./components/ShopPicker";
import HeaderNav from "./components/HeaderNav";
import StockModule from "./components/StockModule";
import SalesExpenseModule from "./components/SalesExpenseModule";
import SupplierLedgerModule from "./components/SupplierLedgerModule";

export default function Dashboard({ user, onSignOut, nav, store }) {
  const { shopId, activeTab, editId, setShopId, setActiveTab } = nav;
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
    error,
    shopsReady,
    shopReady,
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
  } = store;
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

        {!shopsReady || (shopId && shop && !shopReady) ? (
          <Skeleton />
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
            onOpenSupplier={(id) => (window.location.hash = id ? `/${shopId}/suppliers/${id}` : `/${shopId}/suppliers`)}
            items={items}
            suppliers={suppliers}
            ledgerEntries={ledgerEntries}
            onAddSupplier={addSupplier}
            onAddLedgerEntry={addLedgerEntry}
            onUpdateLedgerEntry={updateLedgerEntry}
            onDeleteLedgerEntry={deleteLedgerEntry}
            onUpdateSupplier={updateSupplier}
            onDeleteSupplier={deleteSupplier}
          />
        )}
      </main>
    </div>
  );
}
