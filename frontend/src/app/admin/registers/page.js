"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { PageHeading, btn } from "@/components/admin/ui";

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
      <span className="mb-1 block font-medium text-navy/70">{label}</span>
      {textarea ? (
        <textarea rows={3} value={f[k]} onChange={(e) => set(k, e.target.value)}
          className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none" />
      ) : (
        <input value={f[k]} onChange={(e) => set(k, e.target.value)}
          className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none" />
      )}
    </label>
  );

  return (
    <section className="rounded-xl border border-navy/10 bg-white p-5 shadow-sm">
      {!isNew && (
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold text-navy">
            {KIND_LABEL[register.kind]} · {register.periodEn || register.periodHi}
          </h3>
          <span className="text-xs text-navy/50">{pv.count} rows · ₹{pv.total.toLocaleString("en-IN")}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-navy/70">Register type</span>
          <select value={f.kind} onChange={(e) => set("kind", e.target.value)}
            className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none">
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

      <label className="mt-4 block text-sm">
        <span className="mb-1 block font-medium text-navy/70">
          Rows — one per line, columns in order: <code className="bg-navy/5 px-1">Date, Cheque/Cash, Name, Hq, Company, Given By, Amount</code>.
          Paste straight from Excel (tab-separated) or type comma-separated. ({pv.count} rows · total ₹{pv.total.toLocaleString("en-IN")})
        </span>
        <textarea rows={12} value={f.rowsText} onChange={(e) => set("rowsText", e.target.value)}
          placeholder={"02/04/2025\t000098\tSukhdev Varma'Daughter\tBahraich\tDehat\tSrikant\t5100"}
          className="w-full rounded-lg border border-navy/20 px-3 py-2 font-mono text-xs focus:border-saffron focus:outline-none" />
      </label>

      <div className="mt-4 flex flex-wrap items-end gap-4">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-navy/70">Flat amount (fills blank rows)</span>
          <input type="number" value={f.flatAmount} onChange={(e) => set("flatAmount", e.target.value)}
            className="w-36 rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-navy/70">Sort order</span>
          <input type="number" value={f.order} onChange={(e) => set("order", e.target.value)}
            className="w-24 rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none" />
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm font-medium text-navy/70">
          <input type="checkbox" checked={f.visible} onChange={(e) => set("visible", e.target.checked)} /> Visible on the site
        </label>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button onClick={save} disabled={saving} className={btn("success")}>
          {saving ? "Saving…" : isNew ? "Create register" : "Save"}
        </button>
        {!isNew && <button onClick={remove} disabled={saving} className={btn("danger")}>Delete</button>}
        {msg && <span className="text-sm font-semibold text-navy/70">{msg}</span>}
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
      {registers === null && <p className="text-navy/55">Loading…</p>}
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
