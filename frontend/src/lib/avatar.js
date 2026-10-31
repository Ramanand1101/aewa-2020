// Deterministic, no-network fallback avatar for members who haven't uploaded
// a profile photo. GitHub-identicon style: a small symmetric grid, coloured
// and shaped from a hash of the member's own id, so everyone without a photo
// still looks visually distinct instead of sharing one generic icon.
const PALETTE = ["#6E9B3D", "#84AF50", "#2E7D32", "#C9A227", "#B5651D", "#3B6E8F", "#6A4E9C", "#B3446C"];

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

export function Identicon({ seed, size = 32, className = "" }) {
  const h = hashStr(String(seed || "?"));
  const color = PALETTE[h % PALETTE.length];
  const cols = 5;
  const half = Math.ceil(cols / 2);
  const cells = [];
  let bits = h;
  for (let row = 0; row < cols; row++) {
    for (let col = 0; col < half; col++) {
      bits = (bits * 1103515245 + 12345) & 0x7fffffff;
      if (bits % 2 !== 0) continue;
      cells.push([col, row]);
      if (col !== cols - 1 - col) cells.push([cols - 1 - col, row]);
    }
  }
  const cell = size / cols;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={className} role="img" aria-label="avatar">
      <rect width={size} height={size} fill="#F3F1EA" />
      {cells.map(([c, r], i) => (
        <rect key={i} x={c * cell} y={r * cell} width={cell} height={cell} fill={color} />
      ))}
    </svg>
  );
}
