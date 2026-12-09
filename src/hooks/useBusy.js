import { useRef, useState } from "react";

// Locks a button while its save runs, so a double tap can't create duplicate records.
// The lock also lifts after 8s: offline, Firestore queues the write but never resolves the promise.
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const run = async (fn) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    const release = () => {
      lock.current = false;
      setBusy(false);
    };
    const timer = setTimeout(release, 8000);
    try {
      return await fn();
    } finally {
      clearTimeout(timer);
      release();
    }
  };
  return [busy, run];
}
