"use client";

import { useEffect, useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";

const AUTO_ADVANCE_MS = 5000;
const FALLBACK_SLIDE = { imageUrl: "/img/hero-banner.png", alt: "" };

/**
 * Full-bleed, auto-rotating background layer for the homepage hero. Slides
 * are managed from the admin panel (Hero Slides); with none uploaded it
 * falls back to the static banner image so the hero never looks empty.
 */
export default function HeroBackgroundSlider() {
  const [slides, setSlides] = useState([FALLBACK_SLIDE]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    apiFetch("/api/hero-slides")
      .then((d) => {
        if (d.slides?.length) setSlides(d.slides);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <>
      {slides.map((s, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={s._id || s.imageUrl}
          src={s._id ? assetUrl(s.imageUrl) : s.imageUrl}
          alt={s.alt || ""}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-1000"
          style={{ opacity: i === index ? 1 : 0 }}
          aria-hidden={i !== index}
        />
      ))}
    </>
  );
}
