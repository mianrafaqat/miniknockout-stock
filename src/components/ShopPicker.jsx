import React, { useState } from "react";
import EmptyState from "./EmptyState";
import { useBusy } from "../hooks/useBusy";

export default function ShopPicker({ shops, onAddShop, onOpen }) {
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [busy, run] = useBusy();

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return setErr("Enter a shop name.");
    if (shops.some((x) => x.name.trim().toLowerCase() === name.trim().toLowerCase()))
      return setErr(`"${name.trim()}" already exists.`);
    return run(async () => {
      try {
        await onAddShop(name);
        setName("");
        setErr("");
      } catch {
        setErr("Could not save. Check your internet connection and try again.");
      }
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 pt-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-emerald-950">Your Shops</h1>
        <p className="mt-1 text-sm text-emerald-800/75">
          Choose a shop to manage its stock and suppliers.
        </p>
      </div>

      <section className="rounded-2xl border border-emerald-200/85 bg-white p-5 shadow-2xs">
        {shops.length === 0 ? (
          <EmptyState title="No shops yet" message="Add your first shop below to get started." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {shops.map((shop) => (
              <button
                key={shop.id}
                type="button"
                onClick={() => onOpen(shop.id)}
                className="flex items-center gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4 text-left transition-colors hover:border-emerald-400 hover:bg-emerald-50 cursor-pointer"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-base font-semibold text-white">
                  {shop.name[0].toUpperCase()}
                </span>
                <span className="flex-1 truncate text-sm font-semibold text-emerald-950">
                  {shop.name}
                </span>
                <span className="text-emerald-700" aria-hidden>→</span>
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={submit}
          className="mt-5 flex items-center gap-2 border-t border-emerald-100 pt-5"
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New shop name"
            aria-label="New shop name"
            className="min-w-0 flex-1 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm placeholder:text-emerald-900/40 focus:border-emerald-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy}
            className="shrink-0 whitespace-nowrap rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
          >
            {busy ? "Saving..." : "Add Shop"}
          </button>
        </form>
        {err && <p role="alert" className="mt-3 text-sm text-red-700">{err}</p>}
      </section>
    </div>
  );
}
