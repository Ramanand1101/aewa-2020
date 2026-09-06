export default function DiamondDivider({ className = "" }) {
  return (
    <div className={`flex justify-center gap-3 ${className}`} aria-hidden="true">
      {Array.from({ length: 18 }).map((_, i) => (
        <svg key={i} width="18" height="18" viewBox="0 0 18 18" className="shrink-0">
          <rect x="2" y="2" width="14" height="14" rx="1" transform="rotate(45 9 9)" fill="none" stroke="#6E9B3D" strokeWidth="1" opacity="0.5" />
          <circle cx="9" cy="9" r="1.4" fill="#F0A93E" opacity="0.7" />
        </svg>
      ))}
    </div>
  );
}
