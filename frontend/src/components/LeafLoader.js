// A pulsing leaf — used wherever the site needs a loading state, instead of
// a generic spinner, to keep the agriculture/NGO identity even while idle.
const LEAF_PATH = "M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12";

export default function LeafLoader({ label, className = "", iconClassName = "h-10 w-10" }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-2 py-10 ${className}`}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`animate-pulse text-green ${iconClassName}`}
        aria-hidden="true"
      >
        <path d={LEAF_PATH} />
      </svg>
      {label && <p className="text-sm font-semibold text-ink/60">{label}</p>}
    </div>
  );
}
