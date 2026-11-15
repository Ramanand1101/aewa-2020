"use client";

import { useEffect, useState } from "react";
import { apiFetch, thumbUrl } from "@/lib/api";

const AUTO_ADVANCE_MS = 5000;

/**
 * Auto-rotating image slot for a homepage section (hero background, About
 * photo, etc.), managed from the admin "Home Edit" page. Falls back to a
 * static local image when no slides have been uploaded for `section`.
 *
 * Renders a positioned box (sized via `aspectRatio`, styled via
 * `className`) with each slide absolutely filling it and cross-fading.
 * Pass `fill` instead when the parent itself already defines the box
 * (hero-style full-bleed background) — no `aspectRatio`/`className` needed.
 */
export default function SectionImageSlider({ section, fallback, alt = "", fill = false, aspectRatio, className = "", imgClassName = "object-cover" }) {
  const fallbackSlides = fallback ? [{ imageUrl: fallback, alt }] : [];
  const [slides, setSlides] = useState(fallbackSlides);
  // Hold rendering until the admin slides have loaded — otherwise the static
  // fallback flashes on every refresh before the real photo swaps in.
  const [loaded, setLoaded] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let active = true;
    apiFetch(`/api/site-slides?section=${encodeURIComponent(section)}`)
      .then((d) => {
        if (active && d.slides?.length) setSlides(d.slides);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [section]);

  useEffect(() => {
    setIndex(0);
  }, [slides]);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [slides.length]);

  const images = slides.map((s, i) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={s._id || s.imageUrl}
      src={s._id ? thumbUrl(s.imageUrl, 1280) : s.imageUrl}
      decoding="async"
      alt={s.alt || alt}
      className={`absolute inset-0 h-full w-full transition-opacity duration-1000 ${imgClassName}`}
      style={{ opacity: i === index ? 1 : 0 }}
      aria-hidden={i !== index}
    />
  ));

  const ready = loaded && slides.length > 0;

  if (fill) return ready ? <>{images}</> : null;

  return (
    <div className={`relative overflow-hidden ${className}`} style={{ aspectRatio }}>
      {ready ? images : null}
    </div>
  );
}
