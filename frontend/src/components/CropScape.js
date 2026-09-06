/* Flat placeholder illustration — a paddy field with a tree line on the
   horizon and tall grain stalks up front. Pure SVG, theme colours only
   (light green + yellow + cream). Drop it in as a decorative footer / band
   background; `aria-hidden` since it carries no information. */
export default function CropScape({ className = "" }) {
  const LEAF = "#84AF50"; // light green
  const LEAF_DK = "#6E9B3D"; // slightly deeper green
  const LEAF_PALE = "#C4DBA8"; // pale green
  const GRAIN = "#F0A93E"; // yellow
  const SKY = "#FCFCFA"; // cream

  // a stylised tree: round canopy on a short trunk
  const Tree = ({ x, s = 1, tone = LEAF_DK }) => (
    <g transform={`translate(${x} 120) scale(${s})`}>
      <rect x={-4} y={0} width={8} height={34} rx={3} fill={LEAF_DK} />
      <circle cx={0} cy={-8} r={26} fill={tone} />
      <circle cx={-18} cy={6} r={18} fill={tone} />
      <circle cx={18} cy={6} r={18} fill={tone} />
    </g>
  );

  // a paddy stalk: thin stem with a drooping grain head
  const Stalk = ({ x, y = 250, h = 70, flip = false }) => (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`} stroke={LEAF_DK} strokeWidth={3} strokeLinecap="round" fill="none">
      <path d={`M0 0 C 2 -${h * 0.55} 8 -${h * 0.8} 4 -${h}`} />
      <path d={`M4 -${h} q 16 2 20 16`} stroke={GRAIN} strokeWidth={5} />
      <path d={`M2 -${h * 0.7} q 12 0 16 10`} stroke={GRAIN} strokeWidth={4} />
      <path d={`M1 -${h * 0.45} q 10 0 14 8`} stroke={GRAIN} strokeWidth={4} />
    </g>
  );

  return (
    <svg
      className={`block w-full ${className}`}
      viewBox="0 0 1440 260"
      preserveAspectRatio="xMidYMax slice"
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      {/* soft sun */}
      <circle cx={1230} cy={70} r={44} fill={GRAIN} opacity="0.28" />
      <circle cx={1230} cy={70} r={26} fill={GRAIN} opacity="0.5" />

      {/* tree line on the horizon */}
      <g opacity="0.9">
        <Tree x={80} s={0.9} tone={LEAF} />
        <Tree x={230} s={1.15} />
        <Tree x={360} s={0.8} tone={LEAF} />
        <Tree x={560} s={1} />
        <Tree x={720} s={0.85} tone={LEAF} />
        <Tree x={900} s={1.2} />
        <Tree x={1070} s={0.9} tone={LEAF} />
        <Tree x={1300} s={1} />
      </g>

      {/* layered paddy field bands */}
      <path d="M0 150 C 300 132 620 168 960 148 S 1320 150 1440 146 V 260 H 0 Z" fill={LEAF_PALE} />
      <path d="M0 182 C 280 166 560 198 900 180 S 1280 182 1440 178 V 260 H 0 Z" fill={LEAF} />
      <path d="M0 216 C 320 202 640 232 980 214 S 1300 216 1440 214 V 260 H 0 Z" fill={LEAF_DK} />

      {/* rows of young paddy — little tick marks across the near band */}
      <g stroke={SKY} strokeWidth={2.4} strokeLinecap="round" opacity="0.5">
        {Array.from({ length: 60 }).map((_, i) => {
          const x = 12 + i * 24 + (i % 2) * 6;
          const y = 226 + (i % 3) * 4;
          return <path key={i} d={`M${x} ${y} q -3 -9 -5 -12 M${x} ${y} q 0 -11 1 -14 M${x} ${y} q 3 -9 5 -12`} />;
        })}
      </g>

      {/* tall grain stalks in the foreground corners */}
      <Stalk x={46} h={92} />
      <Stalk x={92} h={68} />
      <Stalk x={1360} h={88} flip />
      <Stalk x={1402} h={64} flip />
    </svg>
  );
}
