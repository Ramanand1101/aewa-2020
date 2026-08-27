export default function MandalaOrnament({ className = "", color = "#D99A3D" }) {
  const rings = [46, 38, 30, 22];
  const dotsPerRing = [24, 20, 16, 12];

  return (
    <svg viewBox="0 0 100 100" className={className} fill="none" aria-hidden="true">
      {rings.map((r, i) => (
        <circle key={r} cx="50" cy="50" r={r} stroke={color} strokeWidth="0.6" opacity={0.55 - i * 0.08} />
      ))}
      {rings.map((r, ringIdx) =>
        Array.from({ length: dotsPerRing[ringIdx] }).map((_, i) => {
          const angle = (i / dotsPerRing[ringIdx]) * Math.PI * 2;
          const x = 50 + r * Math.cos(angle);
          const y = 50 + r * Math.sin(angle);
          return <circle key={`${r}-${i}`} cx={x} cy={y} r="1.1" fill={color} opacity={0.7 - ringIdx * 0.1} />;
        })
      )}
      <circle cx="50" cy="50" r="6" fill={color} opacity="0.85" />
    </svg>
  );
}
