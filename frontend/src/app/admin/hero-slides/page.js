"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";
import { PageHeading, btn } from "@/components/admin/ui";

const BLANK = { alt: "", order: 0 };

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function AdminHeroSlidesPage() {
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(BLANK);
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch("/api/hero-slides/admin/all")
      .then((d) => setSlides(d.slides || []))
      .catch(() => setSlides([]))
      .finally(() => setLoading(false));
  }, []);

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
        await apiFetch("/api/hero-slides", {
          method: "POST",
          body: JSON.stringify({
            fileDataUrl,
            alt: form.alt,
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

  async function toggleVisible(s) {
    setBusyId(s._id);
    try {
      await apiFetch(`/api/hero-slides/${s._id}`, {
        method: "PATCH",
        body: JSON.stringify({ visible: !s.visible })
      });
      load();
    } catch (err) {
      alert(err.message || "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function updateOrder(s, order) {
    setBusyId(s._id);
    try {
      await apiFetch(`/api/hero-slides/${s._id}`, { method: "PATCH", body: JSON.stringify({ order }) });
      load();
    } catch (err) {
      alert(err.message || "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this slide? It will also be removed from storage.")) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/hero-slides/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      alert(err.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  const input = (key, label, props = {}) => (
    <label className="text-sm">
      <span className="mb-1 block font-medium text-navy/70">{label}</span>
      <input
        type={props.type || "text"}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
      />
    </label>
  );

  return (
    <div>
      <PageHeading
        title="Hero Slides"
        subtitle="Upload the photos that auto-rotate in the homepage banner. Wide images (2.3:1 or wider) look best."
      />

      <form onSubmit={submit} className="mt-6 grid gap-4 rounded-xl border border-navy/10 bg-white p-5 shadow-sm sm:grid-cols-3">
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium text-navy/70">
            Image file(s) <span className="text-navy/40">— select multiple</span>
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={pickFiles}
            className="block w-full text-sm text-navy/70 file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white"
          />
          {files.length > 0 && (
            <span className="mt-1 block text-xs text-navy/50">
              {files.length} file{files.length === 1 ? "" : "s"} selected — alt text, link & order below apply to all.
            </span>
          )}
        </label>
        {input("alt", "Alt text (for accessibility)")}
        {input("order", "Sort order (lower first)", { type: "number" })}

        <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-3">
          {previews.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {previews.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={src} alt={`preview ${i + 1}`} className="h-16 w-28 rounded-lg border border-navy/10 object-cover" />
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

      {loading ? (
        <p className="mt-6 text-navy/55">Loading…</p>
      ) : slides.length === 0 ? (
        <p className="mt-6 text-navy/45">No hero slides yet — the homepage falls back to its default banner.</p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {slides.map((s) => (
            <div key={s._id} className="overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl(s.imageUrl)}
                alt={s.alt || ""}
                className={`aspect-[2.3/1] w-full object-cover ${s.visible ? "" : "opacity-40"}`}
              />
              <div className="space-y-2 p-3 text-sm">
                {s.alt && <p className="line-clamp-1 font-semibold text-navy">{s.alt}</p>}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-navy/50">Order</span>
                  <input
                    type="number"
                    defaultValue={s.order}
                    onBlur={(e) => updateOrder(s, Number(e.target.value) || 0)}
                    className="w-16 rounded-md border border-navy/20 px-2 py-1 text-xs focus:border-saffron focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <button
                    disabled={busyId === s._id}
                    onClick={() => toggleVisible(s)}
                    className={btn("ghost") + " !px-2.5 !py-1 text-xs"}
                  >
                    {s.visible ? "Hide" : "Show"}
                  </button>
                  <button
                    disabled={busyId === s._id}
                    onClick={() => remove(s._id)}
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
