"use client";

import { useRef } from "react";
import { assetUrl } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

// One official's card: photo, name, designation, Call / WhatsApp.
function OfficialCard({ o, className = "" }) {
  const { t } = useLanguage();
  return (
    <div data-card className={`round-xl overflow-hidden border border-ink/10 bg-white shadow-sm ${className}`}>
      {o.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={assetUrl(o.photoUrl)} alt="" className="aspect-[4/5] w-full object-cover object-top" />
      ) : (
        <div className="flex aspect-[4/5] w-full items-center justify-center bg-navy/10 text-3xl font-bold text-ink/40">
          {o.name.charAt(0).toUpperCase()}
        </div>
      )}
      <div className="p-3 text-center">
        <p className="text-sm font-bold text-ink">{o.name}</p>
        <p className="text-xs text-saffron">{o.designation}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {o.phone && (
            <a
              href={`tel:${o.phone}`}
              className="round-full border border-ink/15 px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:border-saffron hover:text-saffron"
            >
              📞 {t("officials.call")}
            </a>
          )}
          {(o.whatsapp || o.phone) && (
            <a
              href={`https://wa.me/${(o.whatsapp || o.phone).replace(/\D/g, "")}`}
              target="_blank"
              rel="noreferrer"
              className="round-full border border-green/40 bg-green/5 px-2.5 py-1 text-[11px] font-semibold text-green transition hover:bg-green/10"
            >
              {t("officials.whatsapp")}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

// ‹ › buttons beside a category heading.
function Arrows({ onSlide }) {
  const cls =
    "round-full flex h-8 w-8 items-center justify-center border border-ink/15 text-ink/60 transition hover:border-saffron hover:text-saffron";
  return (
    <div className="flex shrink-0 gap-2">
      <button type="button" onClick={() => onSlide(-1)} aria-label="Previous" className={cls}>
        ‹
      </button>
      <button type="button" onClick={() => onSlide(1)} aria-label="Next" className={cls}>
        ›
      </button>
    </div>
  );
}

// Scrolls a sideways strip by one card.
function slideStrip(el, dir) {
  if (!el) return;
  const card = el.querySelector("[data-card]");
  const step = card ? card.getBoundingClientRect().width + 16 : el.clientWidth;
  el.scrollBy({ left: dir * step, behavior: "smooth" });
}

// One category's officials as a horizontal row — 2 cards visible on a
// phone, more as the viewport widens, via basis percentages rather than a
// fixed item count in JS. Manual left/right arrows only — no auto-advance.
function CategoryRow({ category }) {
  const scrollerRef = useRef(null);

  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-ink">{category.name}</h2>
        <Arrows onSlide={(dir) => slideStrip(scrollerRef.current, dir)} />
      </div>
      <div
        ref={scrollerRef}
        className="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2"
      >
        {category.officials.map((o) => (
          <OfficialCard
            key={o._id}
            o={o}
            className="w-[calc((100%-1rem)/2)] shrink-0 snap-start sm:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-3rem)/4)]"
          />
        ))}
      </div>
    </div>
  );
}

// The committee is shown in full instead, in rows of 5, the next 5 below.
// A wide screen shows the whole row; a phone shows 2 and swipes sideways
// through the rest of that row's 5. The arrows move every row together.
const isCommittee = (category) => /committee|समिति/i.test(category.name || "");
const ROW_SIZE = 5;

function CategoryGrid({ category }) {
  const rows = [];
  for (let i = 0; i < category.officials.length; i += ROW_SIZE) rows.push(category.officials.slice(i, i + ROW_SIZE));
  const rowsRef = useRef(null);
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-ink">{category.name}</h2>
        <Arrows onSlide={(dir) => rowsRef.current?.querySelectorAll("[data-strip]").forEach((el) => slideStrip(el, dir))} />
      </div>
      <div ref={rowsRef} className="mt-4 space-y-4">
        {rows.map((row, i) => (
          <div key={i} data-strip className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2">
            {row.map((o) => (
              <OfficialCard
                key={o._id}
                o={o}
                className="w-[calc((100%-1rem)/2)] shrink-0 snap-start sm:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-4rem)/5)]"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LeadershipCarousel({ categories }) {
  const withMembers = categories.filter((c) => c.officials?.length > 0);
  if (withMembers.length === 0) return null;

  return (
    <div className="min-w-0 space-y-10">
      {withMembers.map((c) => (
        isCommittee(c) ? <CategoryGrid key={c._id} category={c} /> : <CategoryRow key={c._id} category={c} />
      ))}
    </div>
  );
}
