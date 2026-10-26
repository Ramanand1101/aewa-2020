"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, assetUrl } from "@/lib/api";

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

function move(list, index, delta) {
  const to = index + delta;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

function ArrowButtons({ onUp, onDown, upDisabled, downDisabled, label }) {
  const cls =
    "flex h-7 w-7 items-center justify-center rounded-md border border-ink/15 bg-white text-xs font-bold text-ink/60 transition hover:border-saffron hover:text-saffron disabled:cursor-not-allowed disabled:opacity-30";
  return (
    <div className="flex shrink-0 gap-1">
      <button type="button" onClick={onUp} disabled={upDisabled} className={cls} title={`Move ${label} up`} aria-label={`Move ${label} up`}>
        ↑
      </button>
      <button type="button" onClick={onDown} disabled={downDisabled} className={cls} title={`Move ${label} down`} aria-label={`Move ${label} down`}>
        ↓
      </button>
    </div>
  );
}

/**
 * Display order of the location-based officials shown on the public
 * /officials page when a division is picked: whole cities (districts) move
 * up/down as a block, and officials move up/down within their city. Every
 * move is saved straight away as one flat order for the division.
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

  const moveBlock = (bi, delta) => save(move(blocks, bi, delta));
  const moveOfficial = (bi, oi, delta) =>
    save(blocks.map((b, i) => (i === bi ? { ...b, officials: move(b.officials, oi, delta) } : b)));

  const selectCls = "w-full rounded-lg border border-ink/20 bg-white px-3 py-2 text-sm focus:border-saffron focus:outline-none";
  const total = blocks.reduce((n, b) => n + b.officials.length, 0);

  return (
    <section className="mt-10 rounded-xl border border-ink/10 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-lg font-bold text-ink">Division order — cities and officials</h2>
      <p className="mt-1 text-sm text-ink/55">
        The order officials appear in on the public Officials page when someone picks this division. Move a whole city up or down, or
        move an official within their city. Changes save straight away.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">State</span>
          <select value={state} onChange={(e) => setState(e.target.value)} className={selectCls}>
            {states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">Division</span>
          <select value={division} onChange={(e) => setDivision(e.target.value)} className={selectCls}>
            <option value="">— State level (no division) —</option>
            {divisions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 flex min-h-[1.25rem] items-center gap-3 text-xs">
        {saving && <span className="font-semibold text-ink/50">Saving…</span>}
        {error && <span className="font-semibold text-red-600">{error}</span>}
        {!saving && !error && total > 0 && <span className="text-ink/40">{total} officials</span>}
      </div>

      {loading ? (
        <p className="py-6 text-center text-sm text-ink/40">Loading…</p>
      ) : blocks.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink/40">No officials here yet.</p>
      ) : (
        <ol className="mt-2 space-y-4">
          {blocks.map((b, bi) => (
            <li key={b.key} className="rounded-xl border border-ink/10 bg-cream/40">
              <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-3 py-2.5">
                <p className="min-w-0 truncate text-sm font-bold text-ink">
                  <span className="mr-2 text-ink/35">{bi + 1}.</span>
                  {b.name || (division ? `${division} division (no city)` : `${state} (state level)`)}
                  <span className="ml-2 text-xs font-normal text-ink/40">{b.officials.length}</span>
                </p>
                {blocks.length > 1 && (
                  <ArrowButtons
                    label={b.name || "this group"}
                    onUp={() => moveBlock(bi, -1)}
                    onDown={() => moveBlock(bi, 1)}
                    upDisabled={saving || bi === 0}
                    downDisabled={saving || bi === blocks.length - 1}
                  />
                )}
              </div>
              <ul className="space-y-2 p-3">
                {b.officials.map((o, oi) => (
                  <li key={o._id} className="flex items-center gap-2.5 rounded-lg border border-ink/10 bg-white p-2">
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
                    <Link
                      href={`/admin/officials?edit=${encodeURIComponent(o._id)}`}
                      title="Edit"
                      aria-label={`Edit ${o.name}`}
                      className="shrink-0 px-1 text-xs font-bold text-ink/30 hover:text-saffron"
                    >
                      ✎
                    </Link>
                    <ArrowButtons
                      label={o.name}
                      onUp={() => moveOfficial(bi, oi, -1)}
                      onDown={() => moveOfficial(bi, oi, 1)}
                      upDisabled={saving || oi === 0}
                      downDisabled={saving || oi === b.officials.length - 1}
                    />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
