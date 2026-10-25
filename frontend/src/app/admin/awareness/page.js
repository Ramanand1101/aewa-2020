"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { PageHeading, btn } from "@/components/admin/ui";
import LeafLoader from "@/components/LeafLoader";

const EMPTY = { title: "", body: "", author: "", authorTitle: "", active: true };

function PostForm({ initial, onSubmit, onCancel, busy }) {
  const [form, setForm] = useState(initial);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="space-y-3 border border-ink/15 bg-white p-4">
      <div>
        <label className="mb-1 block text-xs font-semibold text-ink/60">Title *</label>
        <input value={form.title} onChange={(e) => set("title", e.target.value)} className="w-full rounded-lg border border-ink/20 px-3 py-2 text-sm focus:border-saffron focus:outline-none" />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-ink/60">Body *</label>
        <textarea
          value={form.body}
          onChange={(e) => set("body", e.target.value)}
          rows={12}
          className="w-full rounded-lg border border-ink/20 px-3 py-2 text-sm focus:border-saffron focus:outline-none"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink/60">Author</label>
          <input value={form.author} onChange={(e) => set("author", e.target.value)} className="w-full rounded-lg border border-ink/20 px-3 py-2 text-sm focus:border-saffron focus:outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink/60">Author title</label>
          <input
            value={form.authorTitle}
            onChange={(e) => set("authorTitle", e.target.value)}
            placeholder="e.g. Board of Patron Member"
            className="w-full rounded-lg border border-ink/20 px-3 py-2 text-sm focus:border-saffron focus:outline-none"
          />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} />
        Active (shown on the home page)
      </label>
      <div className="flex gap-2">
        <button onClick={() => onSubmit(form)} disabled={busy || !form.title.trim() || !form.body.trim()} className={btn("success")}>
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
    if (!window.confirm(`Delete "${post.title}"? This can't be undone.`)) return;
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
        subtitle="Safety/welfare notices shown in the home page's Awareness section — e.g. road safety for field staff."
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
                  <p className="font-bold text-ink">{p.title}</p>
                  {(p.author || p.authorTitle) && (
                    <p className="mt-0.5 text-xs text-ink/50">
                      {p.author}
                      {p.author && p.authorTitle ? " · " : ""}
                      {p.authorTitle}
                    </p>
                  )}
                  <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-ink/70">{p.body}</p>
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
