"use client";

import { useEffect, useRef } from "react";
import { assetUrl } from "@/lib/api";

// One category's officials as a horizontal row — 2 cards visible on a
// phone, more as the viewport widens, via basis percentages rather than a
// fixed item count in JS. Auto-advances, but only once this row has
// actually scrolled into view (an IntersectionObserver gates the timer) —
// every row animating from page load, whether visible or not, made the
// whole page feel like it never stopped moving. Pauses again once scrolled
// back out of view, and a visitor can still swipe/drag or use the
// left/right arrows any time regardless of the timer.
function CategoryRow({ category }) {
  const scrollerRef = useRef(null);
  const rootRef = useRef(null);

  function slide(dir) {
    const el = scrollerRef.current;
    if (!el) return;
    const card = el.querySelector("[data-card]");
    const step = card ? card.getBoundingClientRect().width + 16 : el.clientWidth;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  }

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let intervalId = null;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!intervalId) {
            intervalId = setInterval(() => {
              const el = scrollerRef.current;
              if (!el) return;
              const card = el.querySelector("[data-card]");
              const step = card ? card.getBoundingClientRect().width + 16 : el.clientWidth;
              const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
              el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + step, behavior: "instant" });
            }, 3200);
          }
        } else if (intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(root);
    return () => {
      observer.disconnect();
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  return (
    <div ref={rootRef} className="min-w-0">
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
            className="round-xl w-[calc((100%-1rem)/2)] shrink-0 snap-start overflow-hidden border border-ink/10 bg-white shadow-sm sm:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-3rem)/4)]"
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
    <div className="min-w-0 space-y-10">
      {withMembers.map((c) => (
        <CategoryRow key={c._id} category={c} />
      ))}
    </div>
  );
}
