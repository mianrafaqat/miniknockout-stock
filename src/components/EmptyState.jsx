import React from "react";

export default function EmptyState({ title, message }) {
  return (
    <div className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/60 px-6 py-9 text-center">
      <p className="text-sm font-medium text-emerald-950">{title}</p>
      <p className="mt-1 text-xs text-emerald-800/75">{message}</p>
    </div>
  );
}
