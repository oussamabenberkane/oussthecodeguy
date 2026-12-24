// The Sand hourglass: burning sand in a blown glass, held in forged iron.

import { blow, FULL, GRAINS, H, MID, NECK, seeded, W, type Moment } from "./glass";

/** Height and widest half-width of one glass. */
const TALL = 118;
const WIDE = 74;
const HOLE = 3.5;

const GLASS = blow(TALL, (u) => {
  const shoulder = 0.72;
  const f = u < shoulder ? Math.sin((Math.PI / 2) * (u / shoulder)) ** 1.15 : 1 - 0.13 * ((u - shoulder) / (1 - shoulder)) ** 2;
  return HOLE + (WIDE - HOLE) * f;
});

const SPECKS = Array.from({ length: 900 }, (_, i) => ({
  x: seeded(i, 6) * W,
  y: seeded(i, 7) * H,
  dark: seeded(i, 8) > 0.45,
}));

function heap(c: CanvasRenderingContext2D, bulb: string, edge: number, middle: number, from: number, to: number) {
  c.save();
  c.clip(new Path2D(bulb));
  c.beginPath();
  c.moveTo(0, edge);
  c.quadraticCurveTo(MID * 0.62, edge + (middle - edge) * 0.25, MID, middle);
  c.quadraticCurveTo(MID * 1.38, edge + (middle - edge) * 0.25, W, edge);
  c.lineTo(W, to);
  c.lineTo(0, to);
  c.closePath();
  c.clip();
  const sand = c.createLinearGradient(0, from, 0, to);
  sand.addColorStop(0, "#ffd27a");
  sand.addColorStop(0.25, "#f0a33a");
  sand.addColorStop(1, "#a4501a");
  c.fillStyle = sand;
  c.fillRect(0, 0, W, H);
  for (const s of SPECKS) {
    c.fillStyle = s.dark ? "#6b2c0c66" : "#ffe7ae80";
    c.fillRect(s.x, s.y, 1.1, 1.1);
  }
  c.restore();
}

export function drawSand(c: CanvasRenderingContext2D, { falling, time, ...sand }: Moment) {
  c.clearRect(0, 0, W, H);
  if (sand.upper > 0.002) {
    const surface = NECK - GLASS.reach(sand.upper * FULL) * TALL;
    // The middle sinks first, as it does in a real one.
    const dip = sand.upper < 1 ? Math.min(20, (NECK - surface) * 0.45) : 3;
    heap(c, GLASS.upper, surface, surface + dip, surface, NECK);
  }
  const floor = NECK + TALL;
  let landing = floor;
  if (sand.lower > 0.0005) {
    const edge = NECK + GLASS.reach(1 - sand.lower * FULL) * TALL;
    landing = Math.max(NECK + 14, edge - Math.min(24, (floor - edge) * 0.7 + 3));
    heap(c, GLASS.lower, edge, landing, landing, floor);
  }
  if (!falling) return;

  const top = falling === "pour" ? NECK - TALL : NECK - 2;
  const drop = landing - top;
  const thread = c.createLinearGradient(0, top, 0, landing);
  thread.addColorStop(0, "#f0a33a");
  thread.addColorStop(1, "#ffd27a66");
  c.fillStyle = thread;
  c.fillRect(MID - 0.9, top, 1.8, drop);
  for (const g of GRAINS) {
    const p = (g.start + time * g.speed * (150 / Math.max(60, drop))) % 1;
    const y = top + drop * p ** 1.7;
    const room = Math.abs(y - NECK) < 12 ? 1.6 : 4;
    c.fillStyle = g.bright ? "#fff0c4" : "#f5b14c";
    c.fillRect(MID + g.drift * room * (0.35 + p * 0.65) - g.size / 2, y, g.size, g.size * 1.9);
  }
  // A few grains jump where the stream lands.
  for (const g of GRAINS.slice(0, 16)) {
    const p = (g.start + time * g.speed * 1.4) % 1;
    c.fillStyle = `rgba(255, 210, 122, ${1 - p})`;
    c.fillRect(MID + g.drift * 20 * p, landing - 13 * Math.sin(p * Math.PI) * (g.bright ? 1 : 0.6), 1.2, 1.2);
  }
}

/** Drawn over the sand: the posts, the glass and the caps. */
export function SandFrame() {
  return (
    <svg viewBox={`0 0 ${W} ${H}`}>
      <defs>
        <linearGradient id="wk-iron" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b4a40" />
          <stop offset="0.45" stopColor="#332a26" />
          <stop offset="1" stopColor="#191513" />
        </linearGradient>
        <linearGradient id="wk-post" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1a1614" />
          <stop offset="0.4" stopColor="#6a4c3a" />
          <stop offset="1" stopColor="#171312" />
        </linearGradient>
      </defs>
      {/* posts, forged with a barb in the middle */}
      <g fill="url(#wk-post)" stroke="#0a0908" strokeWidth="0.8">
        <path d="M13 26h8l-1.5 100 6.5 24-6.5 24 1.5 100h-8l1.5-100-9-24 9-24z" />
        <path d="M187 26h-8l1.5 100-6.5 24 6.5 24-1.5 100h8l-1.5-100 9-24-9-24z" />
      </g>
      {/* the glass, over the sand */}
      <g fill="#cfd8dc0a" stroke="#d8d2c4" strokeOpacity="0.5" strokeWidth="1.4">
        <path d={GLASS.upper} />
        <path d={GLASS.lower} />
      </g>
      <g fill="none" stroke="#fff" strokeLinecap="round" strokeOpacity="0.32" strokeWidth="2.4">
        <path d="M40 48c-6 18-3 38 9 54" />
        <path d="M37 232c-1-14 3-26 11-37" />
      </g>
      {/* caps: slabs of iron with chipped edges and a spike at each end */}
      <g fill="url(#wk-iron)" stroke="#8a5233" strokeWidth="1">
        <path d="M8 32 2 14l12 6 5-14 7 9 26-3 4 3 38-1 6-12 6 12 41 1 5-3 23 3 6-9 6 14 11-6-6 18-28 1-3 3-44-3-52 2-5-2z" />
        <path d="M8 268 2 286l12-6 5 14 7-9 22 3 7-3 39 1 6 12 6-12 37-1 7 3 25-3 6 9 6-14 11 6-6-18-25-1-5-3-47 3-53-2-4 2z" />
      </g>
      <path d="M31 24h137M30 276h139" stroke="#c07a45" strokeOpacity="0.45" />
      {/* the collar at the neck */}
      <path d="M84 145h32l4 5-4 5H84l-4-5z" fill="url(#wk-iron)" stroke="#8a5233" strokeWidth="1" />
    </svg>
  );
}
