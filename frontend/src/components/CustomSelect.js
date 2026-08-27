"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Drop-in replacement for a native <select> with a long option list (75
 * districts, etc). A native select's popup is positioned by the browser and
 * tends to cover the whole page with this many options — this renders a
 * small, scrollable panel anchored directly under the field instead.
 *
 * `options`: [{ value, label }]
 */
export default function CustomSelect({ options, value, onChange, placeholder, disabled = false }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    function onClickOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        className="input flex items-center justify-between text-left disabled:cursor-not-allowed disabled:opacity-50"
        onClick={() => setOpen((o) => !o)}
      >
        <span className={selected ? "" : "text-navy/40"}>{selected ? selected.label : placeholder}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && !disabled && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg border border-navy/20 bg-white shadow-lg">
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
              className={`block w-full px-3 py-2 text-left text-sm hover:bg-saffron/10 ${o.value === value ? "bg-saffron/10 font-semibold text-navy" : "text-navy/80"}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
