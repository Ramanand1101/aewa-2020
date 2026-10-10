"use client";

import { useRef } from "react";
import { assetUrl } from "@/lib/api";

// One category's officials as a horizontal row — 2 cards visible on a
// phone, more as the viewport widens, via basis percentages rather than a
// fixed item count in JS. No auto-advance (every row animating on its own
// timer made the whole page feel like it was constantly moving) — it only
// slides on a manual swipe/drag, or the left/right arrow buttons.
function CategoryRow({ category }) {
  const scrollerRef = useRef(null);

  function slide(dir) {
    const el = scrollerRef.current;
    if (!el) return;
    const card = el.querySelector("[data-card]");
    const step = card ? card.getBoundingClientRect().width + 16 : el.clientWidth;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-ink">{category.name}</h2>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => slide(-1)}
            aria-label="Previous"
            className="round-full flex h-8 w-8 items-center justify-center border border-ink/15 text-ink/60 transition hover:border-saffron hover:text-saffron"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => slide(1)}
            aria-label="Next"
            className="round-full flex h-8 w-8 items-center justify-center border border-ink/15 text-ink/60 transition hover:border-saffron hover:text-saffron"
          >
            ›
          </button>
        </div>
      </div>
      <div
        ref={scrollerRef}
        className="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-2"
      >
        {category.officials.map((o) => (
          <div
            key={o._id}
            data-card
            className="round-xl w-[45%] shrink-0 snap-start overflow-hidden border border-ink/10 bg-white shadow-sm sm:w-[31%] lg:w-[23%]"
          >
            {o.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={assetUrl(o.photoUrl)} alt="" className="aspect-[4/5] w-full object-cover object-top" />
            ) : (
              <div className="flex aspect-[4/5] w-full items-center justify-center bg-navy/10 text-3xl font-bold text-ink/40">
                {o.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="p-3 text-center">
              <p className="truncate text-sm font-bold text-ink">{o.name}</p>
              <p className="truncate text-xs text-saffron">{o.designation}</p>
            </div>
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
    <div className="space-y-10">
      {withMembers.map((c) => (
        <CategoryRow key={c._id} category={c} />
      ))}
    </div>
  );
}
