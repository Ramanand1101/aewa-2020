"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";
import { PageHeading, btn } from "@/components/admin/ui";

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Shared multi-image upload + manage grid for one SiteSlide `section`.
function SlideManager({ section, title, hint, aspect }) {
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alt, setAlt] = useState("");
  const [order, setOrder] = useState(0);
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch(`/api/site-slides/admin/all?section=${section}`)
      .then((d) => setSlides(d.slides || []))
      .catch(() => setSlides([]))
      .finally(() => setLoading(false));
  }, [section]);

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
    const baseOrder = Number(order) || 0;
    const failed = [];
    let firstError = "";

    for (let i = 0; i < files.length; i++) {
      try {
        const fileDataUrl = await fileToDataUrl(files[i]);
        await apiFetch("/api/site-slides", {
          method: "POST",
          body: JSON.stringify({ fileDataUrl, section, alt, order: baseOrder + i })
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
      setAlt("");
      setOrder(0);
      e.target.reset();
    }
    setFiles([]);
    setPreviews([]);
    load();
  }

  async function toggleVisible(s) {
    setBusyId(s._id);
    try {
      await apiFetch(`/api/site-slides/${s._id}`, { method: "PATCH", body: JSON.stringify({ visible: !s.visible }) });
      load();
    } catch (err) {
      alert(err.message || "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function updateOrder(s, newOrder) {
    setBusyId(s._id);
    try {
      await apiFetch(`/api/site-slides/${s._id}`, { method: "PATCH", body: JSON.stringify({ order: newOrder }) });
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
      await apiFetch(`/api/site-slides/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      alert(err.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-xl border border-navy/10 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold text-navy">{title}</h2>
      {hint && <p className="mt-1 text-sm text-navy/55">{hint}</p>}

      <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-3">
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
              {files.length} file{files.length === 1 ? "" : "s"} selected — alt text & order below apply to all.
            </span>
          )}
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-navy/70">Sort order (lower first)</span>
          <input
            type="number"
            value={order}
            onChange={(e) => setOrder(e.target.value)}
            className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium text-navy/70">Alt text (for accessibility)</span>
          <input
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>

        <div className="flex flex-wrap items-center gap-4 sm:col-span-3">
          {previews.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {previews.map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={src} alt={`preview ${i + 1}`} className="h-16 w-24 rounded-lg border border-navy/10 object-cover" />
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
        <p className="mt-6 text-navy/45">No images yet — the section falls back to its default image.</p>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {slides.map((s) => (
            <div key={s._id} className="overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={assetUrl(s.imageUrl)}
                alt={s.alt || ""}
                className={`w-full object-cover ${s.visible ? "" : "opacity-40"}`}
                style={{ aspectRatio: aspect }}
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
                  <button disabled={busyId === s._id} onClick={() => toggleVisible(s)} className={btn("ghost") + " !px-2.5 !py-1 text-xs"}>
                    {s.visible ? "Hide" : "Show"}
                  </button>
                  <button disabled={busyId === s._id} onClick={() => remove(s._id)} className={btn("danger") + " !px-2.5 !py-1 text-xs"}>
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const ABOUT_FIELDS = [
  ["aboutEyebrowHi", "Eyebrow — Hindi"],
  ["aboutEyebrowEn", "Eyebrow — English"],
  ["aboutHeading1Hi", "Heading (part 1) — Hindi"],
  ["aboutHeading1En", "Heading (part 1) — English"],
  ["aboutHeading2Hi", "Heading (part 2, green) — Hindi"],
  ["aboutHeading2En", "Heading (part 2, green) — English"],
  ["aboutTextHi", "Paragraph — Hindi", true],
  ["aboutTextEn", "Paragraph — English", true]
];

const CAUSES_FIELDS = [
  ["causesEyebrowHi", "Eyebrow — Hindi"],
  ["causesEyebrowEn", "Eyebrow — English"],
  ["causesHeadingHi", "Heading — Hindi"],
  ["causesHeadingEn", "Heading — English"],
  ["causesViewAllHi", "“View all” button — Hindi"],
  ["causesViewAllEn", "“View all” button — English"],
  ["causesViewAllHref", "“View all” link (URL or path)"],
  ["causesTagHi", "Card tag label — Hindi"],
  ["causesTagEn", "Card tag label — English"],
  ["causesReadMoreHi", "“Read more” button — Hindi"],
  ["causesReadMoreEn", "“Read more” button — English"],
  ...[1, 2, 3, 4].flatMap((n) => [
    [`cause${n}TitleHi`, `Card ${n} title — Hindi`],
    [`cause${n}TitleEn`, `Card ${n} title — English`],
    [`cause${n}DescHi`, `Card ${n} text — Hindi`, true],
    [`cause${n}DescEn`, `Card ${n} text — English`, true],
    [`cause${n}Href`, `Card ${n} link (URL or path)`]
  ])
];

// Reusable text editor for a group of HomeContent fields. `fields` is a list
// of [key, label, multiline?]. Only its own keys are loaded and saved, so
// several editors can share the single /api/home-content document.
function HomeTextEditor({ fields, saveLabel = "Save Text" }) {
  const keys = fields.map(([k]) => k);
  const blank = Object.fromEntries(keys.map((k) => [k, ""]));
  const [form, setForm] = useState(blank);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiFetch("/api/home-content")
      .then((d) => {
        const own = {};
        for (const k of keys) if (d.content?.[k] !== undefined) own[k] = d.content[k];
        setForm({ ...blank, ...own });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function set(key, value) {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/home-content", { method: "PUT", body: JSON.stringify(form) });
      setSaved(true);
    } catch (err) {
      alert(err.message || "Save failed");
    } finally {
      setSaving(false);
    }
  }

  const field = (key, label, multiline = false) => (
    <label key={key} className="text-sm">
      <span className="mb-1 block font-medium text-navy/70">{label}</span>
      {multiline ? (
        <textarea
          rows={4}
          value={form[key]}
          onChange={(e) => set(key, e.target.value)}
          className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
        />
      ) : (
        <input
          value={form[key]}
          onChange={(e) => set(key, e.target.value)}
          className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
        />
      )}
    </label>
  );

  if (loading) return <p className="text-navy/55">Loading…</p>;

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(([key, label, multiline]) => field(key, label, multiline))}
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={saving} className={btn("success")}>
          {saving ? "Saving…" : saveLabel}
        </button>
        {saved && <span className="text-sm font-semibold text-green">Saved.</span>}
      </div>
    </form>
  );
}

export default function AdminHomeEditPage() {
  return (
    <div className="space-y-6">
      <PageHeading title="Home Edit" subtitle="Manage everything shown on the homepage — hero banner, About section, and the ‘Areas We Work In’ cards." />

      <SlideManager
        section="hero"
        title="Hero Banner Slides"
        hint="Wide photos (2.3:1 or wider) auto-rotate behind the top banner heading."
        aspect="2.3/1"
      />

      <section className="rounded-xl border border-navy/10 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-navy">About Section — Text</h2>
        <p className="mt-1 text-sm text-navy/55">The eyebrow, heading and paragraph shown next to the About photo.</p>
        <div className="mt-4">
          <HomeTextEditor fields={ABOUT_FIELDS} />
        </div>
      </section>

      <SlideManager
        section="about"
        title="About Section — Photo(s)"
        hint="Roughly 4:3 photos. With more than one, they auto-rotate."
        aspect="4/3"
      />

      <section className="rounded-xl border border-navy/10 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-navy">&ldquo;Areas We Work In&rdquo; — Text</h2>
        <p className="mt-1 text-sm text-navy/55">The eyebrow, heading and the four card titles in the causes grid.</p>
        <div className="mt-4">
          <HomeTextEditor fields={CAUSES_FIELDS} />
        </div>
      </section>

      {[1, 2, 3, 4].map((n) => (
        <SlideManager
          key={n}
          section={`cause${n}`}
          title={`Areas We Work In — Card ${n} Photo(s)`}
          hint="Tall photo (roughly 3:4). With more than one, they auto-rotate."
          aspect="3/4"
        />
      ))}
    </div>
  );
}
