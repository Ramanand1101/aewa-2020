"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import MandalaOrnament from "./MandalaOrnament";

const AUTO_ADVANCE_MS = 5000;

export default function HeroCarousel({ slides }) {
  const [index, setIndex] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    timerRef.current = setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timerRef.current);
  }, [slides.length]);

  function goTo(i) {
    setIndex(i);
    clearInterval(timerRef.current);
    if (slides.length > 1) {
      timerRef.current = setInterval(() => {
        setIndex((cur) => (cur + 1) % slides.length);
      }, AUTO_ADVANCE_MS);
    }
  }

  if (!slides.length) return null;

  return (
    <div className="relative w-full overflow-hidden bg-navy" style={{ aspectRatio: "2.3/1" }}>
      {slides.map((s, i) => (
        <Link
          key={s.href + i}
          href={s.href}
          className="absolute inset-0 transition-opacity duration-700"
          style={{ opacity: i === index ? 1 : 0, pointerEvents: i === index ? "auto" : "none" }}
          aria-hidden={i !== index}
        >
          <img src={s.img} alt={s.alt} className="h-full w-full object-cover" />
        </Link>
      ))}

      <MandalaOrnament className="pointer-events-none absolute -bottom-6 -right-6 h-28 w-28 opacity-80 sm:h-36 sm:w-36" color="#F0A93E" />

      {slides.length > 1 && (
        <>
          <button
            type="button"
            aria-label="पिछला"
            onClick={() => goTo((index - 1 + slides.length) % slides.length)}
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-2 text-saffron shadow transition hover:bg-white"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <button
            type="button"
            aria-label="अगला"
            onClick={() => goTo((index + 1) % slides.length)}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-2 text-saffron shadow transition hover:bg-white"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 6l6 6-6 6" /></svg>
          </button>

          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`स्लाइड ${i + 1}`}
                onClick={() => goTo(i)}
                className={`h-2.5 rounded-full transition-all ${i === index ? "w-6 bg-gold" : "w-2.5 bg-white/70"}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
