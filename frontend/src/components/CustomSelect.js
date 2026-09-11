"use client";

import { useEffect, useMemo, useRef, useState } from "react";

/**
 * Drop-in replacement for a native <select> with a long option list (75
 * districts, etc). A native select's popup is positioned by the browser and
 * tends to cover the whole page with this many options — this renders a
 * small, scrollable, *searchable* panel anchored directly under the field.
 *
 * `options`: [{ value, label }]
 */
export default function CustomSelect({
  options,
  value,
  onChange,
  placeholder,
  disabled = false,
  compact = false,
  triggerClassName = "",
  multiple = false
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    function onClickOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => searchRef.current?.focus(), 0);
    }
  }, [open]);

  const selectedValues = multiple ? value || [] : null;
  const selected = multiple ? null : options.find((o) => o.value === value);
  const triggerLabel = multiple
    ? selectedValues.length === 0
      ? placeholder
      : selectedValues.length === 1
      ? options.find((o) => o.value === selectedValues[0])?.label ?? placeholder
      : `${selectedValues.length} selected`
    : selected
    ? selected.label
    : placeholder;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => String(o.label).toLowerCase().includes(q));
  }, [options, query]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        className={`flex items-center justify-between text-left disabled:cursor-not-allowed disabled:opacity-50 ${
          compact
            ? "gap-1 rounded-md border border-ink/20 bg-white px-2 py-1 text-xs focus:border-saffron focus:outline-none"
            : "input"
        } ${triggerClassName}`}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={(multiple ? selectedValues.length > 0 : selected) ? "" : "text-ink/40"}>{triggerLabel}</span>
        <svg
          width={compact ? "14" : "16"}
          height={compact ? "14" : "16"}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && !disabled && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-lg border border-ink/20 bg-white shadow-lg">
          {options.length > 8 && (
            <div className="border-b border-ink/10 p-2">
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search…"
                className="w-full rounded-md border border-ink/20 px-2 py-1.5 text-sm focus:border-saffron focus:outline-none"
              />
            </div>
          )}
          <div className="max-h-60 overflow-y-auto">
            {filtered.length === 0 && <p className="px-3 py-2 text-sm text-ink/45">No matches</p>}
            {filtered.map((o) => {
              const isOn = multiple ? selectedValues.includes(o.value) : o.value === value;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => {
                    if (multiple) {
                      const next = isOn ? selectedValues.filter((v) => v !== o.value) : [...selectedValues, o.value];
                      onChange(next);
                    } else {
                      onChange(o.value);
                      setOpen(false);
                    }
                  }}
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-saffron/10 ${
                    isOn ? "bg-saffron/10 font-semibold text-ink" : "text-ink/80"
                  }`}
                >
                  {multiple && (
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        isOn ? "border-saffron bg-saffron text-white" : "border-ink/30"
                      }`}
                      aria-hidden="true"
                    >
                      {isOn && (
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                          <path d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </span>
                  )}
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
