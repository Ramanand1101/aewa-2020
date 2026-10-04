"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { PageHeading, btn } from "@/components/admin/ui";
import LeafLoader from "@/components/LeafLoader";

const KIND_LABEL = {
  gift_marriage: "Gift — Daughter/Sister Marriage",
  accident: "Accident Aid",
  insurance: "Insurance",
  medical: "Medical",
  death: "Death",
  other: "Other"
};
const COLS = ["date", "mode", "name", "hq", "company", "givenBy", "amount"];

const rowsToText = (rows) =>
  (Array.isArray(rows) ? rows : [])
    .map((r) => COLS.map((c) => (c === "amount" ? r[c] || "" : r[c] || "")).join("\t"))
    .join("\n");

const csvEsc = (v) => {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

// Split one CSV line into fields, honouring quotes and escaped quotes ("").
function csvSplit(line) {
  const out = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

function downloadCsv(filename, rows, flat, meta) {
  const head = ["Date", "Cheque/Cash", "Name", "Hq", "Company", "Given By", "Amount"];
  const lines = [];
  if (meta?.title) lines.push(csvEsc(meta.title));
  if (meta?.period) lines.push(csvEsc(meta.period));
  if (lines.length) lines.push("");
  lines.push(head.join(","));
  let total = 0;
  rows.forEach((r) => {
    const amt = r.amount || Number(flat) || 0;
    total += amt;
    lines.push([r.date, r.mode, r.name, r.hq, r.company, r.givenBy, amt].map(csvEsc).join(","));
  });
  lines.push("");
  lines.push(["", "", "", "", "", "Total", total].map(csvEsc).join(","));
  // BOM so Excel opens the UTF-8 (Hindi names) correctly; CRLF line ends.
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function parsePreview(text, flat) {
  const rows = text
    .split("\n")
    .map((l) => l.replace(/^\s*\d+[.)]\s*/, "").trim())
    .filter(Boolean)
    .map((l) => {
      const cells = l.includes("\t") ? l.split("\t") : l.split(/\s*,\s*/);
      const o = {};
      COLS.forEach((c, i) => {
        const v = (cells[i] || "").trim();
        o[c] = c === "amount" ? Number(v.replace(/[^\d.]/g, "")) || 0 : v;
      });
      return o;
    });
  const total = rows.reduce((s, r) => s + (r.amount || Number(flat) || 0), 0);
  return { count: rows.length, total, rows };
}

function RegisterEditor({ register, onSaved, onDeleted }) {
  const isNew = !register;
  const [f, setF] = useState({
    kind: register?.kind || "gift_marriage",
    periodHi: register?.periodHi || "",
    periodEn: register?.periodEn || "",
    titleHi: register?.titleHi || "",
    titleEn: register?.titleEn || "",
    noteHi: register?.noteHi || "",
    noteEn: register?.noteEn || "",
    flatAmount: register?.flatAmount ?? 0,
    order: register?.order ?? 0,
    visible: register?.visible ?? true,
    rowsText: rowsToText(register?.rows)
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [showRaw, setShowRaw] = useState(false);
  const set = (k, v) => {
    setMsg("");
    setF((x) => ({ ...x, [k]: v }));
  };

  const pv = parsePreview(f.rowsText, f.flatAmount);

  async function save() {
    setSaving(true);
    setMsg("");
    try {
      const body = { ...f, rows: f.rowsText, flatAmount: Number(f.flatAmount) || 0, order: Number(f.order) || 0 };
      delete body.rowsText;
      const res = isNew
        ? await apiFetch("/api/sahyog-registers", { method: "POST", body: JSON.stringify(body) })
        : await apiFetch(`/api/sahyog-registers/${register._id}`, { method: "PATCH", body: JSON.stringify(body) });
      onSaved(res.register, isNew);
      if (isNew) setF((x) => ({ ...x, periodHi: "", periodEn: "", titleHi: "", titleEn: "", noteHi: "", noteEn: "", rowsText: "" }));
      else setMsg("Saved.");
    } catch (err) {
      setMsg(err.message || "Save failed");
    } finally {
      setSaving(false);
    }
  }
  async function remove() {
    if (!window.confirm("Delete this register?")) return;
    setSaving(true);
    try {
      await apiFetch(`/api/sahyog-registers/${register._id}`, { method: "DELETE" });
      onDeleted(register._id);
    } catch (err) {
      setMsg(err.message || "Delete failed");
      setSaving(false);
    }
  }

  const inp = (k, label, textarea = false) => (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-ink/70">{label}</span>
      {textarea ? (
        <textarea rows={3} value={f[k]} onChange={(e) => set(k, e.target.value)}
          className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none" />
      ) : (
        <input value={f[k]} onChange={(e) => set(k, e.target.value)}
          className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none" />
      )}
    </label>
  );

  return (
    <section className="rounded-xl border border-ink/10 bg-white p-5 shadow-sm">
      {!isNew && (
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold text-ink">
            {KIND_LABEL[register.kind]} · {register.periodEn || register.periodHi}
          </h3>
          <span className="text-xs text-ink/50">{pv.count} rows · ₹{pv.total.toLocaleString("en-IN")}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink/70">Register type</span>
          <select value={f.kind} onChange={(e) => set("kind", e.target.value)}
            className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none">
            {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <div />
        {inp("periodHi", "Period — Hindi (e.g. अप्रैल 2025 – मार्च 2026)")}
        {inp("periodEn", "Period — English (e.g. April 2025 – March 2026)")}
        {inp("titleHi", "Heading — Hindi")}
        {inp("titleEn", "Heading — English")}
        {inp("noteHi", "Note paragraph — Hindi", true)}
        {inp("noteEn", "Note paragraph — English", true)}
      </div>

      <div className="mt-4 text-sm">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-ink/70">
            Rows: <code className="bg-navy/5 px-1">Date, Cheque/Cash, Name, Hq, Company, Given By, Amount</code>
            &nbsp;· {pv.count} rows · total ₹{pv.total.toLocaleString("en-IN")}
          </span>
          <div className="flex shrink-0 items-center gap-3">
            <label className="cursor-pointer text-xs font-semibold text-saffron underline">
              ⬆ Import CSV file
              <input
                type="file"
                accept=".csv,text/csv,text/plain"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    const HEAD = /^(date|sr|s\.?\s*no|#)\b/i;
                    const text = String(reader.result || "")
                      .replace(/^﻿/, "")
                      .split(/\r?\n/)
                      .map((l) => l.trim())
                      .filter(Boolean)
                      .filter((l, i) => !(i === 0 && HEAD.test(csvSplit(l)[0] || "")))
                      .map((l) => csvSplit(l).join("\t"))
                      .join("\n");
                    set("rowsText", text.trim());
                  };
                  reader.readAsText(file);
                  e.target.value = "";
                }}
              />
            </label>
            <button type="button" onClick={() => setShowRaw((v) => !v)} className="text-xs font-semibold text-ink/50 underline">
              {showRaw ? "Hide text box" : "✎ Edit as text"}
            </button>
          </div>
        </div>
        {(showRaw || pv.count === 0) && (
          <textarea rows={6} value={f.rowsText} onChange={(e) => set("rowsText", e.target.value)}
            placeholder={"02/04/2025\t000098\tSukhdev Varma'Daughter\tBahraich\tDehat\tSrikant\t5100"}
            className="w-full rounded-lg border border-ink/20 px-3 py-2 font-mono text-xs focus:border-saffron focus:outline-none" />
        )}
      </div>

      {/* Live parsed preview — how the rows will actually be saved / shown */}
      <div className="mt-3 overflow-x-auto rounded-lg border border-ink/10">
        <table className="w-full min-w-[720px] border-collapse text-left text-xs">
          <thead className="bg-navy/5 text-ink/60">
            <tr>
              <th className="px-2 py-2 font-semibold">#</th>
              <th className="px-2 py-2 font-semibold">Date</th>
              <th className="px-2 py-2 font-semibold">Cheque/Cash</th>
              <th className="px-2 py-2 font-semibold">Name</th>
              <th className="px-2 py-2 font-semibold">Hq</th>
              <th className="px-2 py-2 font-semibold">Company</th>
              <th className="px-2 py-2 font-semibold">Given By</th>
              <th className="px-2 py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {pv.rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-2 py-4 text-center text-ink/40">No rows yet — paste from Excel above.</td>
              </tr>
            )}
            {pv.rows.map((r, i) => {
              const amt = r.amount || Number(f.flatAmount) || 0;
              return (
                <tr key={i} className={`border-t border-ink/10 ${i % 2 ? "bg-ink/[0.02]" : ""}`}>
                  <td className="px-2 py-1.5 text-ink/40">{i + 1}</td>
                  <td className="whitespace-nowrap px-2 py-1.5">{r.date || "—"}</td>
                  <td className="whitespace-nowrap px-2 py-1.5">{r.mode || "—"}</td>
                  <td className="px-2 py-1.5 font-medium text-ink">{r.name || "—"}</td>
                  <td className="px-2 py-1.5">{r.hq || "—"}</td>
                  <td className="px-2 py-1.5">{r.company || "—"}</td>
                  <td className="px-2 py-1.5">{r.givenBy || "—"}</td>
                  <td className={`whitespace-nowrap px-2 py-1.5 text-right font-semibold ${r.amount ? "text-ink" : "text-saffron"}`}>
                    ₹{amt.toLocaleString("en-IN")}
                    {!r.amount && Number(f.flatAmount) > 0 && <span className="ml-1 text-[10px] font-normal text-ink/40">(flat)</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
          {pv.rows.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-ink/15 bg-navy/5 font-bold text-ink">
                <td className="px-2 py-2" colSpan={7}>{pv.count} rows</td>
                <td className="px-2 py-2 text-right">₹{pv.total.toLocaleString("en-IN")}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-4">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">Flat amount (fills blank rows)</span>
          <input type="number" value={f.flatAmount} onChange={(e) => set("flatAmount", e.target.value)}
            className="w-36 rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">Sort order</span>
          <input type="number" value={f.order} onChange={(e) => set("order", e.target.value)}
            className="w-24 rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none" />
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm font-medium text-ink/70">
          <input type="checkbox" checked={f.visible} onChange={(e) => set("visible", e.target.checked)} /> Visible on the site
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button onClick={save} disabled={saving} className={btn("success")}>
          {saving ? "Saving…" : isNew ? "Create register" : "Save"}
        </button>
        <button
          type="button"
          onClick={() =>
            downloadCsv(
              `AEWA-${f.kind}-${(f.periodEn || f.periodHi || "register").replace(/[^\w-]+/g, "_")}.csv`,
              pv.rows,
              f.flatAmount,
              { title: f.titleEn || f.titleHi, period: f.periodEn || f.periodHi }
            )
          }
          disabled={pv.rows.length === 0}
          className={btn("ghost")}
        >
          ⬇ Download Excel ({pv.count})
        </button>
        {!isNew && <button onClick={remove} disabled={saving} className={btn("danger")}>Delete</button>}
        {msg && <span className="text-sm font-semibold text-ink/70">{msg}</span>}
      </div>
    </section>
  );
}

export default function AdminRegistersPage() {
  const [registers, setRegisters] = useState(null);
  const load = useCallback(() => {
    apiFetch("/api/sahyog-registers/admin/all")
      .then((d) => setRegisters(d.registers || []))
      .catch(() => setRegisters([]));
  }, []);
  useEffect(load, [load]);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Registers"
        subtitle="Year-wise registers (Gift/Marriage, Accident, Insurance…) shown on the public Sahyog List page. Paste rows straight from Excel."
      />
      <RegisterEditor onSaved={(r) => setRegisters((l) => [...(l || []), r])} onDeleted={() => {}} />
      {registers === null && <LeafLoader />}
      {registers?.map((r) => (
        <RegisterEditor
          key={r._id}
          register={r}
          onSaved={(nr) => setRegisters((l) => l.map((x) => (x._id === nr._id ? nr : x)))}
          onDeleted={(id) => setRegisters((l) => l.filter((x) => x._id !== id))}
        />
      ))}
    </div>
  );
}
