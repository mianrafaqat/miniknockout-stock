import React from "react";

// Grey placeholder blocks shown for the few milliseconds before cached data arrives.
export default function Skeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-6 w-40 rounded-lg bg-emerald-100" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-2xl bg-emerald-100/70" />
        ))}
      </div>
      <div className="h-64 rounded-2xl bg-emerald-100/50" />
    </div>
  );
}
