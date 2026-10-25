"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { PageHeading, btn } from "@/components/admin/ui";
import LeafLoader from "@/components/LeafLoader";

const EMPTY = { titleHi: "", titleEn: "", bodyHi: "", bodyEn: "", author: "", authorTitleHi: "", authorTitleEn: "", active: true };

function Field({ label, value, onChange, textarea, rows, placeholder }) {
  const cls = "w-full rounded-lg border border-ink/20 px-3 py-2 text-sm focus:border-saffron focus:outline-none";
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-ink/60">{label}</label>
      {textarea ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows || 10} placeholder={placeholder} className={cls} />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cls} />
      )}
    </div>
  );
}

function PostForm({ initial, onSubmit, onCancel, busy }) {
  const [form, setForm] = useState(initial);
  const [tab, setTab] = useState("hi");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="space-y-4 border border-ink/15 bg-white p-4">
      <div className="flex gap-2">
        {[
          ["hi", "हिंदी"],
          ["en", "English"]
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`round-full px-3.5 py-1.5 text-xs font-bold ${tab === k ? "bg-navy text-white" : "border border-ink/15 text-ink/70 hover:bg-navy/5"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "hi" ? (
        <>
          <Field label="Title (Hindi) *" value={form.titleHi} onChange={(v) => set("titleHi", v)} />
          <Field label="Body (Hindi) *" value={form.bodyHi} onChange={(v) => set("bodyHi", v)} textarea rows={14} />
          <Field label="Author title (Hindi)" value={form.authorTitleHi} onChange={(v) => set("authorTitleHi", v)} placeholder="e.g. बोर्ड ऑफ पैट्रन सदस्य" />
        </>
      ) : (
        <>
          <Field label="Title (English) *" value={form.titleEn} onChange={(v) => set("titleEn", v)} />
          <Field label="Body (English) *" value={form.bodyEn} onChange={(v) => set("bodyEn", v)} textarea rows={14} />
          <Field label="Author title (English)" value={form.authorTitleEn} onChange={(v) => set("authorTitleEn", v)} placeholder="e.g. Board of Patron Member" />
        </>
      )}

      <Field label="Author name (same in both languages)" value={form.author} onChange={(v) => set("author", v)} placeholder="e.g. Rajesh Kumar" />

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} />
        Active (shown on the home page)
      </label>

      <div className="flex gap-2">
        <button
          onClick={() => onSubmit(form)}
          disabled={busy || !form.titleHi.trim() || !form.titleEn.trim() || !form.bodyHi.trim() || !form.bodyEn.trim()}
          className={btn("success")}
        >
          {busy ? "Saving…" : "Save"}
        </button>
        <button onClick={onCancel} className={btn("ghost")}>
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function AwarenessAdminPage() {
  const [posts, setPosts] = useState(null);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function load() {
    apiFetch("/api/awareness/admin/all")
      .then((d) => setPosts(d.posts || []))
      .catch(() => setPosts([]));
  }
  useEffect(load, []);

  async function create(form) {
    setBusy(true);
    setError("");
    try {
      await apiFetch("/api/awareness", { method: "POST", body: JSON.stringify(form) });
      setAdding(false);
      load();
    } catch (err) {
      setError(err.message || "Could not create");
    } finally {
      setBusy(false);
    }
  }

  async function save(id, form) {
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/api/awareness/${id}`, { method: "PATCH", body: JSON.stringify(form) });
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.message || "Could not save");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(post) {
    try {
      await apiFetch(`/api/awareness/${post.id}`, { method: "PATCH", body: JSON.stringify({ active: !post.active }) });
      load();
    } catch (err) {
      setError(err.message || "Could not update");
    }
  }

  async function remove(post) {
    if (!window.confirm(`Delete "${post.titleEn}"? This can't be undone.`)) return;
    try {
      await apiFetch(`/api/awareness/${post.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err.message || "Could not delete");
    }
  }

  if (posts === null) return <LeafLoader label="Loading awareness posts…" />;

  return (
    <div>
      <PageHeading
        title="Awareness"
        subtitle="Safety/welfare notices shown in the home page's Awareness section — written in both Hindi and English, following the site's language toggle."
      >
        {!adding && (
          <button onClick={() => setAdding(true)} className={btn("primary")}>
            + New Post
          </button>
        )}
      </PageHeading>

      {error && <p className="mt-4 text-sm font-semibold text-red-600">{error}</p>}

      {adding && (
        <div className="mt-5">
          <PostForm initial={EMPTY} onSubmit={create} onCancel={() => setAdding(false)} busy={busy} />
        </div>
      )}

      <div className="mt-5 space-y-4">
        {posts.length === 0 && !adding && <p className="py-8 text-center text-sm text-ink/50">No awareness posts yet.</p>}
        {posts.map((p) =>
          editingId === p.id ? (
            <PostForm key={p.id} initial={p} onSubmit={(form) => save(p.id, form)} onCancel={() => setEditingId(null)} busy={busy} />
          ) : (
            <div key={p.id} className="round-xl border border-ink/10 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-ink">{p.titleEn}</p>
                  <p className="font-hi text-sm text-ink/60">{p.titleHi}</p>
                  {(p.author || p.authorTitleEn) && (
                    <p className="mt-1 text-xs text-ink/50">
                      {p.author}
                      {p.author && p.authorTitleEn ? " · " : ""}
                      {p.authorTitleEn}
                    </p>
                  )}
                  <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-ink/70">{p.bodyEn}</p>
                </div>
                <span className={`round-full shrink-0 px-2.5 py-1 text-xs font-bold ${p.active ? "bg-green/15 text-green" : "bg-ink/10 text-ink/50"}`}>
                  {p.active ? "Active" : "Hidden"}
                </span>
              </div>
              <div className="mt-3 flex gap-2">
                <button onClick={() => setEditingId(p.id)} className={btn("ghost")}>
                  Edit
                </button>
                <button onClick={() => toggleActive(p)} className={btn("ghost")}>
                  {p.active ? "Hide from home page" : "Show on home page"}
                </button>
                <button onClick={() => remove(p)} className={btn("danger")}>
                  Delete
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
