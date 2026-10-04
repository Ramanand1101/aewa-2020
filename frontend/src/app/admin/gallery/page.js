"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";
import { Badge, PageHeading, Toolbar, SelectField, btn } from "@/components/admin/ui";
import LeafLoader from "@/components/LeafLoader";

const CATEGORIES = [
  { value: "news_cutting", label: "News cutting" },
  { value: "event", label: "Event" },
  { value: "photo", label: "Photo" },
  { value: "about", label: "About page" }
];

const BLANK = { title: "", category: "news_cutting", publication: "", publishedDate: "", order: 0 };

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function AdminGalleryPage() {
  const [items, setItems] = useState([]);
  const [catFilter, setCatFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(BLANK);
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(null); // { done, total }
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (catFilter) params.set("category", catFilter);
    apiFetch(`/api/gallery/admin/all?${params}`)
      .then((d) => setItems(d.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [catFilter]);

  useEffect(load, [load]);

  function pickFiles(e) {
    const list = Array.from(e.target.files || []);
    setFiles(list);
    setPreviews(list.map((f) => URL.createObjectURL(f)));
  }

  async function submit(e) {
    e.preventDefault();
    if (files.length === 0) {
      setError("Please choose one or more image files.");
      return;
    }
    setSaving(true);
    setError("");
    setProgress({ done: 0, total: files.length });
    const baseOrder = Number(form.order) || 0;
    const failed = [];
    let firstError = "";

    for (let i = 0; i < files.length; i++) {
      try {
        const fileDataUrl = await fileToDataUrl(files[i]);
        await apiFetch("/api/gallery", {
          method: "POST",
          body: JSON.stringify({
            fileDataUrl,
            // title/publication/date apply to every file in this batch
            title: form.title,
            category: form.category,
            publication: form.publication,
            publishedDate: form.publishedDate || undefined,
            order: baseOrder + i
          })
        });
      } catch (err) {
        failed.push(files[i].name || `file ${i + 1}`);
        if (!firstError) firstError = err.message || `HTTP ${err.status || "error"}`;
      }
      setProgress({ done: i + 1, total: files.length });
    }

    setSaving(false);
    setProgress(null);
    if (failed.length) {
      setError(
        `${failed.length}/${files.length} failed — ${firstError}` +
          (failed.length < files.length ? ` (${files.length - failed.length} uploaded)` : "")
      );
    } else {
      setForm(BLANK);
      e.target.reset();
    }
    setFiles([]);
    setPreviews([]);
    load();
  }

  async function toggleVisible(it) {
    setBusyId(it._id);
    try {
      await apiFetch(`/api/gallery/${it._id}`, {
        method: "PATCH",
        body: JSON.stringify({ visible: !it.visible })
      });
      load();
    } catch (err) {
      alert(err.message || "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this image? It will also be removed from storage.")) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/gallery/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      alert(err.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  const input = (key, label, props = {}) => (
    <label className="text-sm">
      <span className="mb-1 block font-medium text-ink/70">{label}</span>
      <input
        type={props.type || "text"}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
      />
    </label>
  );

  return (
    <div>
      <PageHeading title="Gallery" subtitle="Upload newspaper cuttings and event photos shown on the homepage gallery." />

      <form onSubmit={submit} className="mt-6 grid gap-4 rounded-xl border border-ink/10 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">
            Image file(s) <span className="text-ink/40">— select multiple</span>
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={pickFiles}
            className="block w-full text-sm text-ink/70 file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white"
          />
          {files.length > 0 && (
            <span className="mt-1 block text-xs text-ink/50">
              {files.length} file{files.length === 1 ? "" : "s"} selected — title, publication & date below apply to all.
            </span>
          )}
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">Category</span>
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        {input("title", "Title / caption")}
        {input("publication", "Publication (newspaper name)")}
        {input("publishedDate", "Published date", { type: "date" })}
        {input("order", "Sort order (lower first)", { type: "number" })}

        <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-3">
          {previews.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {previews.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={src} alt={`preview ${i + 1}`} className="h-20 w-20 rounded-lg border border-ink/10 object-cover" />
              ))}
            </div>
          )}
          <button type="submit" disabled={saving} className={btn("success")}>
            {saving
              ? progress
                ? `Uploading ${progress.done}/${progress.total}…`
                : "Uploading…"
              : files.length > 1
              ? `Upload ${files.length} images`
              : "Upload image"}
          </button>
          {error && <span className="text-sm font-semibold text-red-600">{error}</span>}
        </div>
      </form>

      <Toolbar>
        <SelectField label="Category" value={catFilter} onChange={setCatFilter} options={CATEGORIES} />
      </Toolbar>

      {loading ? (
        <LeafLoader />
      ) : items.length === 0 ? (
        <p className="mt-6 text-ink/45">No gallery items yet.</p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((it) => (
            <div key={it._id} className="overflow-hidden rounded-xl border border-ink/10 bg-white shadow-sm">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={assetUrl(it.imageUrl)} alt={it.title || ""} className={`aspect-[4/5] w-full object-cover ${it.visible ? "" : "opacity-40"}`} />
                <span className="absolute left-2 top-2">
                  <Badge tone="slate">{it.category}</Badge>
                </span>
              </div>
              <div className="space-y-1 p-3 text-sm">
                {it.title && <p className="line-clamp-2 font-semibold text-ink">{it.title}</p>}
                {it.publication && <p className="text-xs text-ink/55">{it.publication}</p>}
                <div className="flex items-center justify-between pt-2">
                  <button
                    disabled={busyId === it._id}
                    onClick={() => toggleVisible(it)}
                    className={btn("ghost") + " !px-2.5 !py-1 text-xs"}
                  >
                    {it.visible ? "Hide" : "Show"}
                  </button>
                  <button
                    disabled={busyId === it._id}
                    onClick={() => remove(it._id)}
                    className={btn("danger") + " !px-2.5 !py-1 text-xs"}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
