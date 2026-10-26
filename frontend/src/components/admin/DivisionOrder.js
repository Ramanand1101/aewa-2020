"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch, assetUrl } from "@/lib/api";
import { btn } from "@/components/admin/ui";

const DIVISION_LEVEL = "__division__";

// Split a division's officials (already in display order) into city blocks,
// in the order each city first appears — officials with no district are the
// division's own office bearers and form their own block.
function toBlocks(officials) {
  const blocks = [];
  const byKey = new Map();
  for (const o of officials) {
    const key = o.district?._id || o.districtId || DIVISION_LEVEL;
    if (!byKey.has(key)) {
      const block = { key, name: o.district?.name || null, officials: [] };
      byKey.set(key, block);
      blocks.push(block);
    }
    byKey.get(key).officials.push(o);
  }
  return blocks;
}

function moveTo(list, from, to) {
  if (from === to || from < 0 || to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

// Small arrows for touch screens, where drag-and-drop doesn't work.
function StepButtons({ onBack, onForward, backDisabled, forwardDisabled, label, horizontal = false }) {
  const cls =
    "flex h-6 w-6 items-center justify-center rounded text-[11px] font-bold text-ink/35 transition hover:bg-saffron/10 hover:text-saffron disabled:cursor-not-allowed disabled:opacity-20 disabled:hover:bg-transparent";
  return (
    <span className="flex shrink-0">
      <button type="button" onClick={onBack} disabled={backDisabled} className={cls} title={`Move ${label} ${horizontal ? "left" : "up"}`} aria-label={`Move ${label} ${horizontal ? "left" : "up"}`}>
        {horizontal ? "←" : "↑"}
      </button>
      <button type="button" onClick={onForward} disabled={forwardDisabled} className={cls} title={`Move ${label} ${horizontal ? "right" : "down"}`} aria-label={`Move ${label} ${horizontal ? "right" : "down"}`}>
        {horizontal ? "→" : "↓"}
      </button>
    </span>
  );
}

/**
 * Same board layout as the category board above, for the location-based
 * officials shown on the public /officials page when a division is picked:
 * one column per city (district). Drag a column's header to move the whole
 * city; drag an official to reorder within their city (an official's city
 * itself is changed in their edit form, not here). Arrow buttons do the same
 * on touch screens. Every move saves straight away as one flat order.
 */
export default function DivisionOrder() {
  const [states, setStates] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [state, setState] = useState("");
  const [division, setDivision] = useState("");
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const dragBlock = useRef(null); // block index
  const dragOfficial = useRef(null); // { block, index }

  useEffect(() => {
    apiFetch("/api/locations/states")
      .then((d) => {
        const list = d.states || [];
        setStates(list);
        setState((s) => s || (list.includes("Uttar Pradesh") ? "Uttar Pradesh" : list[0] || ""));
      })
      .catch(() => setStates([]));
  }, []);

  useEffect(() => {
    setDivision("");
    if (!state) return setDivisions([]);
    apiFetch(`/api/locations/divisions?state=${encodeURIComponent(state)}`)
      .then((d) => setDivisions(d.divisions || []))
      .catch(() => setDivisions([]));
  }, [state]);

  const load = useCallback(() => {
    if (!state) return;
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ state });
    if (division) params.set("division", division);
    apiFetch(`/api/officials?${params}`)
      .then((d) => setBlocks(toBlocks(d.officials || [])))
      .catch((err) => {
        setBlocks([]);
        setError(err.message || "Could not load officials");
      })
      .finally(() => setLoading(false));
  }, [state, division]);

  useEffect(load, [load]);

  async function save(nextBlocks) {
    if (nextBlocks === blocks) return;
    const previous = blocks;
    setBlocks(nextBlocks);
    setSaving(true);
    setError("");
    try {
      await apiFetch("/api/officials/reorder/location", {
        method: "PATCH",
        body: JSON.stringify({ order: nextBlocks.flatMap((b) => b.officials.map((o) => o._id)) })
      });
    } catch (err) {
      setBlocks(previous);
      setError(err.message || "Could not save the new order");
    } finally {
      setSaving(false);
    }
  }

  const moveBlock = (from, to) => save(moveTo(blocks, from, to));
  const moveOfficial = (bi, from, to) => {
    const officials = moveTo(blocks[bi].officials, from, to);
    if (officials !== blocks[bi].officials) save(blocks.map((b, i) => (i === bi ? { ...b, officials } : b)));
  };

  // ---- drag a city column by its header ----
  function onBlockDrop(targetIndex) {
    const from = dragBlock.current;
    dragBlock.current = null;
    if (from === null || from === undefined) return;
    moveBlock(from, targetIndex);
  }

  // ---- drag an official within their own city ----
  function onOfficialDrop(bi, targetIndex) {
    const drag = dragOfficial.current;
    dragOfficial.current = null;
    if (!drag || drag.block !== bi) return; // a city change happens in the edit form
    moveOfficial(bi, drag.index, Math.min(targetIndex, blocks[bi].officials.length - 1));
  }

  const selectCls = "w-full rounded-lg border border-ink/20 bg-white px-3 py-2 text-sm focus:border-saffron focus:outline-none";
  const total = blocks.reduce((n, b) => n + b.officials.length, 0);
  const blockTitle = (b) => b.name || (division ? `${division} division (no city)` : `${state} (state level)`);

  return (
    <section className="mt-10">
      <h2 className="text-lg font-bold text-ink">Division order — cities and officials</h2>
      <p className="mt-1 text-sm text-ink/55">
        The order officials appear in on the public Officials page for a division. Drag a city&apos;s header to move the whole city; drag
        an official to reorder within their city. Changes save straight away.
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-ink/10 bg-white p-4 shadow-sm">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">State</span>
          <select value={state} onChange={(e) => setState(e.target.value)} className={selectCls + " w-56"}>
            {states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">Division</span>
          <select value={division} onChange={(e) => setDivision(e.target.value)} className={selectCls + " w-64"}>
            <option value="">— State level (no division) —</option>
            {divisions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <span className="pb-2 text-xs">
          {saving ? (
            <span className="font-semibold text-ink/50">Saving…</span>
          ) : error ? (
            <span className="font-semibold text-red-600">{error}</span>
          ) : total > 0 ? (
            <span className="text-ink/40">
              {blocks.length} {blocks.length === 1 ? "city" : "cities"} · {total} officials
            </span>
          ) : null}
        </span>
        <button type="button" onClick={load} className={btn("ghost") + " ml-auto !px-3 !py-1.5 text-xs"}>
          Refresh
        </button>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-ink/40">Loading…</p>
      ) : blocks.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink/40">No officials here yet.</p>
      ) : (
        <div className="mt-6 flex items-start gap-5 overflow-x-auto pb-4">
          {blocks.map((b, bi) => (
            <div
              key={b.key}
              className="round-xl w-72 shrink-0 border border-ink/10 bg-white shadow-sm"
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => (dragBlock.current !== null ? onBlockDrop(bi) : onOfficialDrop(bi, b.officials.length - 1))}
            >
              <div
                draggable={blocks.length > 1}
                onDragStart={() => {
                  dragBlock.current = bi;
                  dragOfficial.current = null;
                }}
                onDragEnd={() => (dragBlock.current = null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.stopPropagation();
                  if (dragBlock.current !== null) onBlockDrop(bi);
                }}
                className={`flex items-center justify-between gap-2 border-b border-ink/10 bg-navy/[0.03] px-3 py-2.5 ${
                  blocks.length > 1 ? "cursor-grab active:cursor-grabbing" : ""
                }`}
              >
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink" title={blockTitle(b)}>
                  <span className="mr-1.5 text-ink/30">{bi + 1}.</span>
                  {blockTitle(b)}
                </span>
                <span className="shrink-0 text-xs text-ink/40">{b.officials.length}</span>
                {blocks.length > 1 && (
                  <StepButtons
                    horizontal
                    label={blockTitle(b)}
                    onBack={() => moveBlock(bi, bi - 1)}
                    onForward={() => moveBlock(bi, bi + 1)}
                    backDisabled={saving || bi === 0}
                    forwardDisabled={saving || bi === blocks.length - 1}
                  />
                )}
              </div>

              <div className="min-h-[80px] space-y-2 p-3">
                {b.officials.map((o, oi) => (
                  <div
                    key={o._id}
                    draggable={b.officials.length > 1}
                    onDragStart={(e) => {
                      e.stopPropagation();
                      dragOfficial.current = { block: bi, index: oi };
                      dragBlock.current = null;
                    }}
                    onDragEnd={() => (dragOfficial.current = null)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.stopPropagation();
                      if (dragOfficial.current) onOfficialDrop(bi, oi);
                    }}
                    className={`flex items-center gap-2.5 rounded-lg border border-ink/10 bg-cream/60 p-2 ${
                      b.officials.length > 1 ? "cursor-grab active:cursor-grabbing" : ""
                    }`}
                  >
                    {o.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={assetUrl(o.photoUrl)} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy/10 text-xs font-bold text-ink/40">
                        {o.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{o.name}</p>
                      <p className="truncate text-xs text-ink/50">{o.designation}</p>
                    </div>
                    {/* Edit opens the full Officials form (photo, location, contacts). */}
                    <Link
                      href={`/admin/officials?edit=${encodeURIComponent(o._id)}`}
                      title="Edit"
                      aria-label={`Edit ${o.name}`}
                      className="shrink-0 px-1 text-xs font-bold text-ink/30 hover:text-saffron"
                    >
                      ✎
                    </Link>
                    {b.officials.length > 1 && (
                      <StepButtons
                        label={o.name}
                        onBack={() => moveOfficial(bi, oi, oi - 1)}
                        onForward={() => moveOfficial(bi, oi, oi + 1)}
                        backDisabled={saving || oi === 0}
                        forwardDisabled={saving || oi === b.officials.length - 1}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
