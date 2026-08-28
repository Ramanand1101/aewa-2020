"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Custom dropdown for the long post/designation list on the register form.
 * A native <select> with 25+ options renders its popup wherever the browser
 * decides (often covering the top of the page) — this renders a small,
 * scrollable panel anchored directly under the trigger instead, with posts
 * grouped by category (sticky group headers, no pricing shown).
 */
export default function PostSelect({ groups, value, onSelect, placeholder }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    function onClickOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className="input flex items-center justify-between text-left"
        onClick={() => setOpen((o) => !o)}
      >
        <span className={value ? "" : "text-navy/40"}>{value || placeholder}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-lg border border-navy/20 bg-white shadow-lg">
          {groups.map((g) => (
            <div key={g.type}>
              <div className="sticky top-0 z-10 border-y border-navy/10 bg-navy/5 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-navy/60 first:border-t-0">
                {g.label}
              </div>
              <div className="flex flex-wrap items-center gap-x-0.5 gap-y-1 px-3 py-2">
                {g.posts.map((p, i) => (
                  <span key={p} className="flex items-center">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(p, g.type);
                        setOpen(false);
                      }}
                      className={`rounded px-1 py-0.5 text-sm hover:bg-saffron/10 ${p === value ? "font-bold text-saffron" : "text-navy/80"}`}
                    >
                      {p}
                    </button>
                    {i < g.posts.length - 1 && <span className="text-navy/30">/</span>}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
