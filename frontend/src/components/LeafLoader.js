"use client";

// Site-wide loading indicator — a looping Lottie animation, used wherever
// the UI needs a block-level loading state (full-page boot screens, admin
// list/table loaders, section loaders). Same component name/props kept so
// every existing call site (`<LeafLoader />`, `label`, `iconClassName`)
// still works after swapping the old pulsing-leaf SVG for this animation.
import { Lottie } from "lottie-react";
import loadingAnimation from "@/assets/loading.json";

export default function LeafLoader({ label, className = "", iconClassName = "h-44 w-44" }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-1 py-10 ${className}`}>
      <Lottie src={loadingAnimation} autoplay loop className={iconClassName} />
      {label && <p className="text-sm font-semibold text-ink/60">{label}</p>}
    </div>
  );
}
