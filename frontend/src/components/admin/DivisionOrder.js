"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch, assetUrl } from "@/lib/api";
import { btn } from "@/components/admin/ui";

const STATE_LEVEL = "__state__";

function moveTo(list, from, to) {
  if (from === to || from < 0 || to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

// Small arrows for touch screens, where drag-and-drop doesn't work.
function StepButtons({ onUp, onDown, upDisabled, downDisabled, label }) {
  const cls =
    "flex h-6 w-6 items-center justify-center rounded text-[11px] font-bold text-ink/35 transition hover:bg-saffron/10 hover:text-saffron disabled:cursor-not-allowed disabled:opacity-20 disabled:hover:bg-transparent";
  return (
    <span className="flex shrink-0">
      <button type="button" onClick={onUp} disabled={upDisabled} className={cls} title={`Move ${label} up`} aria-label={`Move ${label} up`}>
        ↑
      </button>
      <button type="button" onClick={onDown} disabled={downDisabled} className={cls} title={`Move ${label} down`} aria-label={`Move ${label} down`}>
        ↓
      </button>
    </span>
  );
}

/**
 * Same board layout as the category board above, for the location-based
 * officials on the public /officials page: one column per division of the
 * chosen state (plus the state's own office bearers), each holding that
 * division's officials as one list in display order — whatever their city.
 * Drag (or use the arrows) to reorder within a division; moving someone to
 * another division is done in their edit form. Every move saves straight
 * away for that division.
 */
export default function DivisionOrder() {
  const [states, setStates] = useState([]);
  const [state, setState] = useState("");
  const [columns, setColumns] = useState([]); // [{ key, title, officials }]
  const [loading, setLoading] = useState(false);
  const [savingKey, setSavingKey] = useState(null);
  const [error, setError] = useState("");

  const drag = useRef(null); // { col, index }

  useEffect(() => {
    apiFetch("/api/locations/states")
      .then((d) => {
        const list = d.states || [];
        setStates(list);
        setState((s) => s || (list.includes("Uttar Pradesh") ? "Uttar Pradesh" : list[0] || ""));
      })
      .catch(() => setStates([]));
  }, []);

  const load = useCallback(async () => {
    if (!state) return;
    setLoading(true);
    setError("");
    try {
      const enc = encodeURIComponent(state);
      const { divisions = [] } = await apiFetch(`/api/locations/divisions?state=${enc}`);
      const [stateLevel, ...perDivision] = await Promise.all([
        apiFetch(`/api/officials?state=${enc}`),
        ...divisions.map((d) => apiFetch(`/api/officials?state=${enc}&division=${encodeURIComponent(d)}`))
      ]);
      setColumns([
        { key: STATE_LEVEL, title: `${state} (state level)`, officials: stateLevel.officials || [] },
        ...divisions.map((d, i) => ({ key: d, title: d, officials: perDivision[i].officials || [] }))
      ]);
    } catch (err) {
      setColumns([]);
      setError(err.message || "Could not load officials");
    } finally {
      setLoading(false);
    }
  }, [state]);

  useEffect(() => {
    load();
  }, [load]);

  async function moveOfficial(ci, from, to) {
    const col = columns[ci];
    const officials = moveTo(col.officials, from, to);
    if (officials === col.officials) return;
    const previous = columns;
    setColumns(columns.map((c, i) => (i === ci ? { ...c, officials } : c)));
    setSavingKey(col.key);
    setError("");
    try {
      await apiFetch("/api/officials/reorder/location", {
        method: "PATCH",
        body: JSON.stringify({ order: officials.map((o) => o._id) })
      });
    } catch (err) {
      setColumns(previous);
      setError(err.message || "Could not save the new order");
    } finally {
      setSavingKey(null);
    }
  }

  function onDrop(ci, targetIndex) {
    const d = drag.current;
    drag.current = null;
    if (!d || d.col !== ci) return; // a division change happens in the edit form
    moveOfficial(ci, d.index, Math.min(targetIndex, columns[ci].officials.length - 1));
  }

  const total = columns.reduce((n, c) => n + c.officials.length, 0);
  const saving = savingKey !== null;

  return (
    <section className="mt-10">
      <h2 className="text-lg font-bold text-ink">Division order</h2>
      <p className="mt-1 text-sm text-ink/55">
        The order officials appear in on the public Officials page when someone picks a division. Drag an official (or use the arrows)
        to reorder within their division. Changes save straight away.
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-ink/10 bg-white p-4 shadow-sm">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">State</span>
          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="w-56 rounded-lg border border-ink/20 bg-white px-3 py-2 text-sm focus:border-saffron focus:outline-none"
          >
            {states.map((s) => (
              <option key={s} value={s}>
                {s}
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
              {columns.length - 1} divisions · {total} officials
            </span>
          ) : null}
        </span>
        <button type="button" onClick={load} className={btn("ghost") + " ml-auto !px-3 !py-1.5 text-xs"}>
          Refresh
        </button>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-ink/40">Loading…</p>
      ) : (
        <div className="mt-6 flex items-start gap-5 overflow-x-auto pb-4">
          {columns.map((col, ci) => (
            <div
              key={col.key}
              className="round-xl w-72 shrink-0 border border-ink/10 bg-white shadow-sm"
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => onDrop(ci, col.officials.length - 1)}
            >
              <div className="flex items-center justify-between gap-2 border-b border-ink/10 bg-navy/[0.03] px-3 py-2.5">
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink" title={col.title}>
                  {col.title}
                </span>
                <span className="shrink-0 text-xs text-ink/40">{savingKey === col.key ? "Saving…" : col.officials.length}</span>
              </div>

              <div className="min-h-[80px] space-y-2 p-3">
                {col.officials.length === 0 && <p className="py-4 text-center text-xs text-ink/40">No officials</p>}
                {col.officials.map((o, oi) => (
                  <div
                    key={o._id}
                    draggable={col.officials.length > 1}
                    onDragStart={() => (drag.current = { col: ci, index: oi })}
                    onDragEnd={() => (drag.current = null)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.stopPropagation();
                      onDrop(ci, oi);
                    }}
                    className={`flex items-center gap-2.5 rounded-lg border border-ink/10 bg-cream/60 p-2 ${
                      col.officials.length > 1 ? "cursor-grab active:cursor-grabbing" : ""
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
                      <p className="truncate text-xs text-ink/50">
                        {o.designation}
                        {o.district?.name ? ` · ${o.district.name}` : ""}
                      </p>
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
                    {col.officials.length > 1 && (
                      <StepButtons
                        label={o.name}
                        onUp={() => moveOfficial(ci, oi, oi - 1)}
                        onDown={() => moveOfficial(ci, oi, oi + 1)}
                        upDisabled={saving || oi === 0}
                        downDisabled={saving || oi === col.officials.length - 1}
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
