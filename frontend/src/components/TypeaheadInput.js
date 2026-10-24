"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * A plain text input that shows a filtered suggestion list as you type —
 * unlike CustomSelect (a button you click to open a separate search panel),
 * typing here directly filters and free text is allowed (picking a
 * suggestion is a shortcut, not a requirement). The panel floats via a
 * portal, same reasoning as CustomSelect: a plain absolutely-positioned
 * panel spills out of whatever short/narrow container it's in.
 *
 * `options`: string[]
 */
export default function TypeaheadInput({ options, value, onChange, placeholder, className = "", disabled = false, otherLabel }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState(null);
  const inputRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    function onClickOutside(e) {
      if (
        inputRef.current &&
        !inputRef.current.contains(e.target) &&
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
    if (!inputRef.current) return;
    const r = inputRef.current.getBoundingClientRect();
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

  const q = value.trim().toLowerCase();
  const filtered = q ? options.filter((o) => o.toLowerCase().includes(q)) : options;

  return (
    <div className="relative">
      <input
        ref={inputRef}
        className={`input ${className} ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        autoComplete="off"
      />

      {open &&
        (filtered.length > 0 || otherLabel) &&
        coords &&
        createPortal(
          <div
            ref={panelRef}
            style={{ position: "fixed", top: coords.top, left: coords.left, width: coords.width }}
            className="z-[100] max-h-60 overflow-y-auto rounded-lg border border-ink/20 bg-white shadow-lg"
          >
            {filtered.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => {
                  onChange(o);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-ink/80 hover:bg-saffron/10"
              >
                {o}
              </button>
            ))}
            {otherLabel && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(true);
                  inputRef.current?.focus();
                }}
                className="flex w-full items-center gap-2 border-t border-ink/10 px-3 py-2 text-left text-sm font-semibold text-saffron hover:bg-saffron/10"
              >
                {otherLabel}
              </button>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
