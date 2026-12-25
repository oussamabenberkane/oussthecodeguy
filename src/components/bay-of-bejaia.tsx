// Béjaïa at night, seen from the water: Mount Gouraya with its fort on top, the
// town at its foot, and Cap Carbon to the east with its lighthouse, the one lime
// light. Plain SVG, drawn on the server. It is what the footer shows until the
// WebGL scene (bay-stage.tsx) takes over in the same place, and without WebGL.

import { FAR, FORT, GOURAYA, HEIGHT, LAMP, LEFT, RIGHT, SEA, WIDTH, townWindows, type Point } from "./bay-shape";

const STARS: Point[] = [
  [70, 88], [168, 52], [262, 104], [352, 62], [446, 44], [505, 60], [716, 46], [792, 78], [868, 42],
  [936, 104], [1064, 58], [1130, 122], [1218, 74], [1306, 128], [1384, 56], [1476, 110], [1552, 68],
];

const line = (points: Point[]) => "M" + points.map((p) => p.join(" ")).join("L");

const windows = townWindows(84);
const panes = (points: Point[]) => points.map(([x, y]) => `M${x} ${y}h3v3h-3z`).join("");
const reflections = windows
  .filter((_, i) => i % 4 === 0)
  .map(([x], i) => `M${x - 5} ${SEA + 7 + (i % 5) * 6}h${8 + (i % 3) * 5}`)
  .join("");

export default function BayOfBejaia() {
  return (
    <svg
      className="foot-bay"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="foot-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0c3049" />
          <stop offset="0.6" stopColor="#04141f" />
        </linearGradient>
        <radialGradient id="foot-glow">
          <stop offset="0" stopColor="#bdf345" stopOpacity="0.55" />
          <stop offset="1" stopColor="#bdf345" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g fill="#dbe9f2" opacity="0.6">
        {STARS.map(([x, y], i) => (
          <circle key={x} cx={x} cy={y} r={i % 3 ? 1.1 : 1.7} />
        ))}
      </g>
      <path d={`${line(FAR)}V${SEA}z`} fill="#0e3650" />
      <path d={`${line(GOURAYA)}H${LEFT}z`} fill="#061b2a" />
      <path d={`${line(FORT)}z`} fill="#061b2a" />
      <rect x={LEFT} y={SEA} width={RIGHT - LEFT} height={HEIGHT} fill="url(#foot-water)" />
      <path d={panes(windows.filter((_, i) => i % 3))} fill="#f0cf8a" opacity="0.5" />
      <path d={panes(windows.filter((_, i) => i % 3 === 0))} fill="#ffe2a6" />
      <path d={reflections} stroke="#f0cf8a" strokeWidth="1.5" opacity="0.28" />
      {/* the lighthouse, and its light on the water */}
      <path d="M997 166l1.5-15h3l1.5 15z" fill="#dbe9f2" />
      <circle cx={LAMP[0]} cy={LAMP[1]} r="52" fill="url(#foot-glow)" />
      <path
        d="M982 279h36M987 288h26M980 297h34M990 307h22M986 318h24M994 329h14"
        stroke="#bdf345"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.4"
      />
      <circle cx={LAMP[0]} cy={LAMP[1]} r="3.6" fill="#bdf345" />
    </svg>
  );
}
