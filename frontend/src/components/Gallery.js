"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import RemoteImage from "@/components/RemoteImage";
import { useLanguage } from "@/lib/LanguageContext";

const FILTERS = [
  { key: "all", label: { hi: "सभी", en: "All" } },
  { key: "news_cutting", label: { hi: "समाचार पत्र", en: "News Coverage" } },
  { key: "event", label: { hi: "कार्यक्रम", en: "Events" } },
  { key: "photo", label: { hi: "तस्वीरें", en: "Photos" } }
];

export default function Gallery() {
  const { lang } = useLanguage();
  const INITIAL = 12;
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("all");
  const [active, setActive] = useState(null); // lightbox item
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    apiFetch("/api/gallery?limit=200")
      .then((d) => setItems(d.items || []))
      .catch(() => setItems([]));
  }, []);

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") setActive(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (items.length === 0) return null;

  const availableFilters = FILTERS.filter(
    (f) => f.key === "all" || items.some((it) => it.category === f.key)
  );
  const filtered = filter === "all" ? items : items.filter((it) => it.category === filter);
  const shown = expanded ? filtered : filtered.slice(0, INITIAL);

  return (
    <section className="w-full bg-cream py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 px-4 sm:px-10 lg:px-32">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-green">
            {lang === "hi" ? "गैलरी" : "Gallery"}
          </p>
          <h2 className="font-serif mt-2 text-3xl font-bold leading-tight text-ink sm:text-4xl">
            {lang === "hi" ? "समाचार पत्रों में हम" : "In the News & In Action"}
          </h2>
        </div>
        {availableFilters.length > 2 && (
          <div className="flex flex-wrap gap-2">
            {availableFilters.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  filter === f.key
                    ? "bg-navy text-white"
                    : "border border-ink/15 text-ink/70 hover:bg-navy/5"
                }`}
              >
                {f.label[lang] || f.label.en}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 grid grid-cols-2 gap-4 px-4 sm:grid-cols-3 sm:gap-5 sm:px-10 lg:grid-cols-4 lg:px-32">
        {shown.map((it) => (
          <button
            key={it._id}
            onClick={() => setActive(it)}
            className="group round-lg relative overflow-hidden bg-white shadow-card transition duration-200 hover:-translate-y-1 hover:shadow-lifted"
          >
            <RemoteImage
              src={it.imageUrl}
              width={500}
              alt={it.title || "Gallery image"}
              className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            />
            {(it.title || it.publication) && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 to-transparent p-3 text-left opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                {it.title && <p className="line-clamp-2 text-xs font-semibold text-white">{it.title}</p>}
                {it.publication && <p className="text-[11px] text-white/70">{it.publication}</p>}
              </div>
            )}
          </button>
        ))}
      </div>

      {filtered.length > INITIAL && (
        <div className="mt-8 flex justify-center">
          <button
            onClick={() => setExpanded((v) => !v)}
            className="rounded-full border border-ink/20 px-6 py-2.5 text-sm font-semibold text-ink transition hover:bg-navy hover:text-white"
          >
            {expanded
              ? lang === "hi"
                ? "कम दिखाएँ"
                : "Show less"
              : lang === "hi"
              ? `सभी ${filtered.length} तस्वीरें देखें`
              : `View all ${filtered.length} photos`}
          </button>
        </div>
      )}

      {active && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/80 p-4"
          onClick={() => setActive(null)}
        >
          <div className="max-h-[90vh] max-w-4xl overflow-auto rounded-xl bg-white p-3" onClick={(e) => e.stopPropagation()}>
            <RemoteImage
              src={active.imageUrl}
              width={1600}
              loading="eager"
              alt={active.title || "Gallery image"}
              className="mx-auto max-h-[75vh] w-auto rounded-lg"
            />
            <div className="flex items-start justify-between gap-4 px-1 pt-3">
              <div>
                {active.title && <p className="font-semibold text-ink">{active.title}</p>}
                <p className="text-sm text-ink/55">
                  {[active.publication, active.publishedDate && new Date(active.publishedDate).toLocaleDateString("en-IN")]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <button onClick={() => setActive(null)} className="rounded-md border border-ink/20 px-3 py-1 text-sm font-semibold text-ink">
                {lang === "hi" ? "बंद करें" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
