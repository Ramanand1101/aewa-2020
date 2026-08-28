"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Category selector for the register form. Payment is decided by category
 * alone, not by the specific post, so each whole category row (name + its
 * posts) is one clickable target — the post list is shown only so a member
 * can see which category their designation falls under.
 */
export default function CategorySelect({ groups, value, onSelect, placeholder }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    function onClickOutside(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const selected = groups.find((g) => g.type === value);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className="input flex items-center justify-between text-left"
        onClick={() => setOpen((o) => !o)}
      >
        <span className={selected ? "" : "text-navy/40"}>{selected ? selected.label : placeholder}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-lg border border-navy/20 bg-white shadow-lg">
          {groups.map((g) => (
            <button
              key={g.type}
              type="button"
              onClick={() => {
                onSelect(g.type);
                setOpen(false);
              }}
              className={`block w-full border-b border-navy/10 px-3 py-2 text-left last:border-b-0 hover:bg-saffron/10 ${g.type === value ? "bg-saffron/10" : ""}`}
            >
              <p className={`text-sm font-bold uppercase tracking-wide ${g.type === value ? "text-saffron" : "text-navy"}`}>{g.label}</p>
              <p className="mt-0.5 text-xs text-navy/50">{g.posts.join(" / ")}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
