// The drawing the footer ends on: Béjaïa at night, seen from the water. Mount
// Gouraya with its fort on top, the town at its foot, and Cap Carbon to the
// east with its lighthouse, the one lime light. Plain SVG, drawn on the server.

type Point = [x: number, y: number];

const SEA = 270; // where the water starts

const GOURAYA: Point[] = [
  [0, 205], [90, 190], [170, 196], [260, 168], [340, 150], [420, 120], [480, 96], [540, 70],
  [580, 52], [610, 44], [650, 58], [700, 84], [750, 98], [800, 120], [840, 112], [870, 128],
  [910, 160], [945, 176], [975, 168], [1000, 164], [1025, 170], [1045, 200], [1060, 236], [1072, SEA],
];

// The mountains across the bay.
const FAR: Point[] = [
  [960, SEA], [1040, 246], [1150, 232], [1240, 212], [1330, 222], [1420, 194], [1500, 207], [1600, 186],
  [1600, SEA],
];

const STARS: Point[] = [
  [70, 88], [168, 52], [262, 104], [352, 62], [446, 44], [505, 60], [716, 46], [792, 78], [868, 42],
  [936, 104], [1064, 58], [1130, 122], [1218, 74], [1306, 128], [1384, 56], [1476, 110], [1552, 68],
];

const line = (points: Point[]) => "M" + points.map((p) => p.join(" ")).join("L");

/** Evenly scattered numbers from 0 to 1, the same on every render. */
const scatter = (i: number, step: number) => (i * step) % 1;

// Windows: closer together near the water, none higher than the lower slopes.
const windows = Array.from({ length: 84 }, (_, i): Point => [
  Math.round(290 + scatter(i + 1, 0.618034) * 590),
  Math.round(262 - scatter(i + 1, 0.754878) ** 2 * 66),
]);
const panes = (points: Point[]) => points.map(([x, y]) => `M${x} ${y}h3v3h-3z`).join("");
const reflections = windows
  .filter((_, i) => i % 4 === 0)
  .map(([x], i) => `M${x - 5} ${SEA + 7 + (i % 5) * 6}h${8 + (i % 3) * 5}`)
  .join("");

export default function BayOfBejaia() {
  return (
    <svg className="foot-bay" viewBox="0 30 1600 310" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="foot-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0c3049" />
          <stop offset="1" stopColor="#04141f" />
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
      <path d={line(FAR) + "z"} fill="#0e3650" />
      <path d={`${line(GOURAYA)}L0 ${SEA}z`} fill="#061b2a" />
      {/* the fort on the summit */}
      <path d="M598 50V39h5v3h4v-3h6v3h4v-3h5v11z" fill="#061b2a" />
      <rect y={SEA} width="1600" height="70" fill="url(#foot-water)" />
      <path d={panes(windows.filter((_, i) => i % 3))} fill="#f0cf8a" opacity="0.5" />
      <path d={panes(windows.filter((_, i) => i % 3 === 0))} fill="#ffe2a6" />
      <path d={reflections} stroke="#f0cf8a" strokeWidth="1.5" opacity="0.28" />
      {/* the lighthouse, and its light on the water */}
      <path d="M997 166l1.5-15h3l1.5 15z" fill="#dbe9f2" />
      <g className="foot-light">
        <circle cx="1000" cy="148" r="52" fill="url(#foot-glow)" />
        <path
          d="M982 279h36M987 288h26M980 297h34M990 307h22M986 318h24M994 329h14"
          stroke="#bdf345"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.6"
        />
      </g>
      <circle cx="1000" cy="148" r="3.6" fill="#bdf345" />
    </svg>
  );
}
