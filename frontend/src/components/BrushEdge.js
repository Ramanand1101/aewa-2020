"use client";

/* Torn-paper / brush edge for a coloured band. Renders a cream strip whose
   edge is roughened with an feTurbulence displacement map, sitting half in /
   half out of the band so the band tears into the page. Pair one `top` and
   one `bottom` inside a `relative isolate overflow-hidden` band.

   `fill` should match the surrounding page background (default cream). */
export default function BrushEdge({ position = "top", seed = 7, fill = "#fcfcfa" }) {
  const id = `brush-${position}-${seed}`;
  return (
    <svg
      className={`pointer-events-none absolute inset-x-0 ${position === "top" ? "-top-px" : "-bottom-px"} h-12 w-full sm:h-16`}
      viewBox="0 0 1440 64"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <filter id={id} x="-5%" y="-60%" width="110%" height="220%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.045" numOctaves="3" seed={seed} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="38" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <rect
        x="-40"
        y={position === "top" ? "-46" : "34"}
        width="1520"
        height="80"
        fill={fill}
        filter={`url(#${id})`}
      />
    </svg>
  );
}
