"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Drop-in replacement for a native <select> with a long option list (75
 * districts, etc). A native select's popup is positioned by the browser and
 * tends to cover the whole page with this many options — this renders a
 * small, scrollable, *searchable* panel anchored directly under the field.
 *
 * The panel is rendered through a portal into document.body, positioned by
 * the trigger's own viewport coordinates (`position: fixed`) rather than
 * nested inside whatever card/sidebar the field happens to live in. A plain
 * `position: absolute` panel only ever floats relative to its nearest
 * positioned ancestor — inside a narrow, short sidebar card (or anything
 * with `position: sticky`) a tall options list spills out past that
 * ancestor's own border, reading as two separate boxes awkwardly
 * overlapping instead of one clean floating menu. The portal sidesteps that
 * entirely: the panel floats freely above the whole page, like a native
 * select's popup would.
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
  const [coords, setCoords] = useState(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    function onClickOutside(e) {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target) &&
        panelRef.current &&
        !panelRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const reposition = () => {
    if (!triggerRef.current) return;
    const r = triggerRef.current.getBoundingClientRect();
    // A compact trigger (e.g. an inline table-cell select) can be far
    // narrower than its own option labels need — floor the panel at a
    // sensible width instead of cramming the search box/options into
    // however wide the trigger happens to be.
    setCoords({ top: r.bottom + 4, left: r.left, width: Math.max(r.width, 200) });
  };

  useLayoutEffect(() => {
    if (!open) return;
    reposition();
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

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
    <div className="relative">
      <button
        ref={triggerRef}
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

      {open &&
        !disabled &&
        coords &&
        createPortal(
          <div
            ref={panelRef}
            style={{ position: "fixed", top: coords.top, left: coords.left, width: coords.width }}
            className="z-[100] overflow-hidden rounded-lg border border-ink/20 bg-white shadow-lg"
          >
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
          </div>,
          document.body
        )}
    </div>
  );
}
