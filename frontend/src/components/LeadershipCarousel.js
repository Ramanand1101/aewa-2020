"use client";

import { useEffect, useRef } from "react";
import { assetUrl } from "@/lib/api";

// One category's officials as an auto-sliding horizontal row — 2 cards
// visible on a phone, more as the viewport widens, via basis percentages
// rather than a fixed item count in JS. Auto-advances by one card width
// every few seconds and loops back to the start at the end; still a plain
// scrollable row so a visitor can drag/swipe through it manually too.
function CategoryRow({ category }) {
  const scrollerRef = useRef(null);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const id = setInterval(() => {
      const card = el.querySelector("[data-card]");
      const step = card ? card.getBoundingClientRect().width + 16 : el.clientWidth;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + step, behavior: "smooth" });
    }, 3200);
    return () => clearInterval(id);
  }, []);

  return (
    <div>
      <h2 className="text-xl font-bold text-ink">{category.name}</h2>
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
