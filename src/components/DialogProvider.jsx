import AmountInput from "./AmountInput";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

const DialogContext = createContext(null);

// In-app replacements for window.confirm / prompt / alert (they look the same on every phone and match the app).
//   confirm({ title, message, confirmText, danger }) -> true | false
//   ask({ title, message, fields: [{ label, value, placeholder, amount }], confirmText }) -> string[] | null
//   alert({ title, message }) -> undefined
export const useDialog = () => useContext(DialogContext);

const inputClass =
  "w-full rounded-xl border border-emerald-200 bg-white px-4 py-3 text-base text-emerald-950 focus:border-emerald-600 focus:outline-none";

function DialogBox({ dialog, onClose }) {
  const { kind, title, message, fields = [], confirmText, danger } = dialog;
  const [values, setValues] = useState(() => fields.map((f) => f.value ?? ""));
  const firstRef = useRef(null);

  useEffect(() => {
    firstRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose(kind === "confirm" ? false : kind === "ask" ? null : undefined);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [kind, onClose]);

  const cancel = () => onClose(kind === "confirm" ? false : kind === "ask" ? null : undefined);
  const submit = (e) => {
    e.preventDefault();
    onClose(kind === "confirm" ? true : kind === "ask" ? values : undefined);
  };

  const main = danger ? "bg-red-600 hover:bg-red-700" : "bg-emerald-700 hover:bg-emerald-800";
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && cancel()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onSubmit={submit}
        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
      >
        <h2 className="text-lg font-semibold text-emerald-950">{title}</h2>
        {message && <p className="mt-2 whitespace-pre-line text-sm text-emerald-900/80">{message}</p>}
        {fields.map((f, i) => (
          <div key={f.label} className="mt-4">
            <label className="mb-1.5 block text-sm font-medium text-emerald-900" htmlFor={`dlg-${i}`}>{f.label}</label>
            {f.amount ? (
              <AmountInput id={`dlg-${i}`} value={values[i]} placeholder={f.placeholder} onChange={(v) => setValues((a) => a.map((x, j) => (j === i ? v : x)))} className={inputClass} />
            ) : (
              <input
                id={`dlg-${i}`}
                ref={i === 0 ? firstRef : null}
                value={values[i]}
                placeholder={f.placeholder}
                onChange={(e) => setValues((v) => v.map((x, j) => (j === i ? e.target.value : x)))}
                className={inputClass}
              />
            )}
          </div>
        ))}
        <div className="mt-5 flex gap-2">
          {kind !== "alert" && (
            <button type="button" onClick={cancel} className="flex-1 rounded-xl border border-emerald-300 px-4 py-3 text-base font-medium text-emerald-900 hover:bg-emerald-50 cursor-pointer">
              Cancel
            </button>
          )}
          <button
            type="submit"
            ref={kind === "ask" ? null : firstRef}
            className={`flex-1 rounded-xl px-4 py-3 text-base font-semibold text-white cursor-pointer ${main}`}
          >
            {confirmText || (kind === "alert" ? "OK" : kind === "ask" ? "Save" : "Confirm")}
          </button>
        </div>
      </form>
    </div>
  );
}

export function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const open = useCallback((cfg) => new Promise((resolve) => setDialog({ ...cfg, resolve })), []);
  const api = useMemo(
    () => ({
      confirm: (o) => open({ kind: "confirm", ...o }),
      ask: (o) => open({ kind: "ask", ...o }),
      alert: (o) => open({ kind: "alert", ...o }),
    }),
    [open]
  );
  const close = useCallback(
    (value) => {
      dialog?.resolve(value);
      setDialog(null);
    },
    [dialog]
  );

  return (
    <DialogContext.Provider value={api}>
      {children}
      {dialog && <DialogBox key={dialog.title + dialog.kind} dialog={dialog} onClose={close} />}
    </DialogContext.Provider>
  );
}
