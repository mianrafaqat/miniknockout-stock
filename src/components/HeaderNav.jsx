import React from "react";

export default function HeaderNav({ shopName, onBack, activeTab, setActiveTab }) {
  const tabClass = (tab) =>
    `flex-1 sm:flex-none whitespace-nowrap px-2.5 sm:px-4 py-2.5 sm:py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
      activeTab === tab
        ? "bg-emerald-700 text-white shadow-2xs"
        : "text-emerald-900 hover:bg-emerald-100/80"
    }`;

  return (
    <header className="border-b border-emerald-200/80 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-emerald-950">
            {shopName}
          </h1>
          <button
            type="button"
            onClick={onBack}
            className="text-xs text-emerald-700 hover:underline cursor-pointer"
          >
            ← All shops
          </button>
        </div>

        <nav className="flex w-full sm:w-auto items-center gap-1 sm:gap-2 rounded-2xl bg-emerald-50/90 p-1.5 border border-emerald-200/80">
          <button
            type="button"
            onClick={() => setActiveTab("sales")}
            className={tabClass("sales")}
          >
            <span className="sm:hidden">Sales</span>
            <span className="hidden sm:inline">Sales &amp; Expenses</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("stock")}
            className={tabClass("stock")}
          >
            Stock Counts
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("suppliers")}
            className={tabClass("suppliers")}
          >
            Supplier Ledger
          </button>
        </nav>
      </div>
    </header>
  );
}
