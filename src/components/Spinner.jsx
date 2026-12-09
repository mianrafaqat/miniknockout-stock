import React from "react";

// Centered loading spinner. "screen" fills the viewport (first load); otherwise it fits inside the page.
export default function Spinner({ screen = false }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`flex items-center justify-center ${screen ? "min-h-screen bg-[#f4faf5]" : "py-24"}`}
    >
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-700" />
    </div>
  );
}
