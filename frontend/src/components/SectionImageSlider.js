"use client";

import { useEffect, useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";

const AUTO_ADVANCE_MS = 5000;

export default function SectionImageSlider({ section, fallback, alt = "", fill = false, aspectRatio, className = "" }) {
  const fallbackSlides = fallback ? [{ imageUrl: fallback, alt }] : [];
  const [slides, setSlides] = useState(fallbackSlides);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let active = true;
    apiFetch(`/api/site-slides?section=${encodeURIComponent(section)}`)
      .then((d) => {
        if (active && d.slides?.length) setSlides(d.slides);
      })
      .catch(() => {});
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
      src={s._id ? assetUrl(s.imageUrl) : s.imageUrl}
      alt={s.alt || alt}
      className="absolute inset-0 h-full w-full object-cover transition-opacity duration-1000"
      style={{ opacity: i === index ? 1 : 0 }}
      aria-hidden={i !== index}
    />
  ));

  const hasImages = slides.length > 0;

  if (fill) {
    return hasImages ? (
      <>{images}</>
    ) : (
      <div className="flex h-full w-full items-center justify-center bg-ink/10 text-sm font-medium text-ink/50">
        Image jald hi upload hogi
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden ${className}`} style={{ aspectRatio }}>
      {hasImages ? (
        images
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-ink/10 text-sm font-medium text-ink/50">
          Image jald hi upload hogi
        </div>
      )}
    </div>
  );
}