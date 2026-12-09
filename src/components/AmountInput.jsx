import React, { useLayoutEffect, useRef } from "react";

const group = (v) => {
  const [i, d] = v.split(".");
  const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return d === undefined ? g : `${g}.${d}`;
};

// Shows 100,000 while typing but hands the parent the plain "100000", so existing logic is unchanged.
export default function AmountInput({ value, onChange, integer = false, ...props }) {
  const ref = useRef(null);
  const caret = useRef(null); // digits/dots to the left of the cursor, restored after commas are inserted

  const handle = (e) => {
    const el = e.target;
    caret.current = el.value.slice(0, el.selectionStart).replace(integer ? /[^\d]/g : /[^\d.]/g, "").length;
    const raw = el.value.replace(integer ? /[^\d]/g : /[^\d.]/g, "");
    const [i, ...rest] = raw.split(".");
    onChange(rest.length ? `${i}.${rest.join("")}` : i);
  };

  useLayoutEffect(() => {
    const el = ref.current;
    if (caret.current === null || !el || document.activeElement !== el) return;
    let n = caret.current;
    let pos = 0;
    while (n > 0 && pos < el.value.length) {
      if (/[\d.]/.test(el.value[pos])) n--;
      pos++;
    }
    el.setSelectionRange(pos, pos);
    caret.current = null;
  });

  return (
    <input
      ref={ref}
      type="text"
      inputMode={integer ? "numeric" : "decimal"}
      autoComplete="off"
      value={group(String(value ?? ""))}
      onChange={handle}
      {...props}
    />
  );
}
