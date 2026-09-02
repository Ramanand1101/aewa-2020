"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { PageHeading, btn } from "@/components/admin/ui";

const membersToText = (members) =>
  (Array.isArray(members) ? members : [])
    .map((m) => (m.detail ? `${m.name} — ${m.detail}` : m.name))
    .join("\n");

const membersCount = (text) => text.split("\n").map((l) => l.trim()).filter(Boolean).length;

function BatchEditor({ batch, onSaved, onDeleted }) {
  const isNew = !batch;
  const [form, setForm] = useState({
    periodHi: batch?.periodHi || "",
    periodEn: batch?.periodEn || "",
    noteHi: batch?.noteHi || "",
    noteEn: batch?.noteEn || "",
    perMember: batch?.perMember ?? 5000,
    order: batch?.order ?? 0,
    visible: batch?.visible ?? true,
    membersText: membersToText(batch?.members)
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const set = (k, v) => {
    setMsg("");
    setForm((f) => ({ ...f, [k]: v }));
  };

  async function save() {
    setSaving(true);
    setMsg("");
    try {
      const body = {
        periodHi: form.periodHi,
        periodEn: form.periodEn,
        noteHi: form.noteHi,
        noteEn: form.noteEn,
        perMember: Number(form.perMember) || 0,
        order: Number(form.order) || 0,
        visible: form.visible,
        members: form.membersText // server parses "Name — Detail" per line
      };
      const res = isNew
        ? await apiFetch("/api/accident-aid", { method: "POST", body: JSON.stringify(body) })
        : await apiFetch(`/api/accident-aid/${batch._id}`, { method: "PATCH", body: JSON.stringify(body) });
      onSaved(res.batch, isNew);
      if (isNew)
        setForm({ periodHi: "", periodEn: "", noteHi: "", noteEn: "", perMember: 5000, order: 0, visible: true, membersText: "" });
      else setMsg("Saved.");
    } catch (err) {
      setMsg(err.message || "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this batch and all its members?")) return;
    setSaving(true);
    try {
      await apiFetch(`/api/accident-aid/${batch._id}`, { method: "DELETE" });
      onDeleted(batch._id);
    } catch (err) {
      setMsg(err.message || "Delete failed");
      setSaving(false);
    }
  }

  const n = membersCount(form.membersText);
  const total = n * (Number(form.perMember) || 0);

  const field = (k, label, textarea = false, rows = 3) => (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-navy/70">{label}</span>
      {textarea ? (
        <textarea
          rows={rows}
          value={form[k]}
          onChange={(e) => set(k, e.target.value)}
          className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
        />
      ) : (
        <input
          value={form[k]}
          onChange={(e) => set(k, e.target.value)}
          className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
        />
      )}
    </label>
  );

  return (
    <section className="rounded-xl border border-navy/10 bg-white p-5 shadow-sm">
      {!isNew && (
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold text-navy">{batch.periodHi || batch.periodEn}</h3>
          <span className="text-xs text-navy/50">{n} members · ₹{total.toLocaleString("en-IN")}</span>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("periodHi", "Period — Hindi")}
        {field("periodEn", "Period — English")}
        {field("noteHi", "Note paragraph — Hindi", true, 4)}
        {field("noteEn", "Note paragraph — English", true, 4)}
      </div>

      <label className="mt-4 block text-sm">
        <span className="mb-1 block font-medium text-navy/70">
          Members — one per line, format <code className="bg-navy/5 px-1">Name — Detail</code> ({n} entered)
        </span>
        <textarea
          rows={10}
          value={form.membersText}
          onChange={(e) => set("membersText", e.target.value)}
          placeholder={"सुरेश मद्धेशिया जी — IIL, सिद्धार्थनगर\nहरि बंश यादव जी — अंकुर सीड्स, अयोध्या"}
          className="w-full rounded-lg border border-navy/20 px-3 py-2 font-mono text-sm focus:border-saffron focus:outline-none"
        />
      </label>

      <div className="mt-4 flex flex-wrap items-end gap-4">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-navy/70">Per member (₹)</span>
          <input
            type="number"
            value={form.perMember}
            onChange={(e) => set("perMember", e.target.value)}
            className="w-32 rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-navy/70">Sort order</span>
          <input
            type="number"
            value={form.order}
            onChange={(e) => set("order", e.target.value)}
            className="w-24 rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm font-medium text-navy/70">
          <input type="checkbox" checked={form.visible} onChange={(e) => set("visible", e.target.checked)} />
          Visible on the site
        </label>
        <span className="pb-2 text-sm font-semibold text-navy">
          Total: ₹{total.toLocaleString("en-IN")}
        </span>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button onClick={save} disabled={saving} className={btn("success")}>
          {saving ? "Saving…" : isNew ? "Create batch" : "Save"}
        </button>
        {!isNew && (
          <button onClick={remove} disabled={saving} className={btn("danger")}>
            Delete
          </button>
        )}
        {msg && <span className="text-sm font-semibold text-navy/70">{msg}</span>}
      </div>
    </section>
  );
}

export default function AdminAccidentAidPage() {
  const [batches, setBatches] = useState(null);

  const load = useCallback(() => {
    apiFetch("/api/accident-aid/admin/all")
      .then((d) => setBatches(d.batches || []))
      .catch(() => setBatches([]));
  }, []);
  useEffect(load, [load]);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Accident Aid"
        subtitle="Year-wise batches of the flat ₹5,000 support for members with minor road-accident injuries and no insurance payout. Shown on the public Sahyog List page."
      />

      <BatchEditor
        onSaved={(b) => setBatches((list) => [...(list || []), b].sort((a, x) => a.order - x.order))}
        onDeleted={() => {}}
      />

      {batches === null && <p className="text-navy/55">Loading…</p>}
      {batches?.map((b) => (
        <BatchEditor
          key={b._id}
          batch={b}
          onSaved={(nb) => setBatches((list) => list.map((x) => (x._id === nb._id ? nb : x)))}
          onDeleted={(id) => setBatches((list) => list.filter((x) => x._id !== id))}
        />
      ))}
    </div>
  );
}
