// The Noir hourglass: a hard black cut-out against a cold moon, flat red sand and
// falling snow. On pause time slows to a stop, and the grains hang in the air with
// the rings they left behind them.

import { blow, FULL, GRAINS, H, MID, NECK, seeded, W, type Moment } from "./glass";

const WHITE = "#e9e7e0";
const BLACK = "#07090c";
const RED = "#d0161f";
const DRIED = "#7c0d13";

const TALL = 112;
const WIDE = 62;
/** Straight cuts only: out to the shoulder, straight up, and in at the cap. */
const SHOULDER = 15 / 24;
const COLLAR = 22 / 24;
const GLASS = blow(TALL, (u) => {
  if (u < SHOULDER) return 3 + (WIDE - 3) * (u / SHOULDER);
  return u <= COLLAR ? WIDE : WIDE - 14 * ((u - COLLAR) / (1 - COLLAR));
});

const FLAKES = Array.from({ length: 80 }, (_, i) => {
  const near = seeded(i, 13);
  return {
    x: seeded(i, 11) * W,
    y: seeded(i, 12) * H,
    size: 0.5 + near * 1.2,
    speed: 7 + near * 17,
    sway: 2 + seeded(i, 14) * 6,
    phase: seeded(i, 15) * Math.PI * 2,
  };
});
const CHIPS = Array.from({ length: 260 }, (_, i) => ({ x: seeded(i, 16) * W, y: seeded(i, 17) * H }));

function snow(c: CanvasRenderingContext2D, time: number) {
  c.fillStyle = "#fff";
  for (const f of FLAKES) {
    const y = ((f.y + time * f.speed) % (H + 8)) - 4;
    c.globalAlpha = 0.35 + f.size * 0.35;
    c.beginPath();
    c.arc(f.x + Math.sin(time * 0.5 + f.phase) * f.sway, y, f.size, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

/** Sand in one glass: flat ink, lit from the left, with a straight-cut surface. */
function heap(c: CanvasRenderingContext2D, bulb: string, edge: number, middle: number, to: number) {
  const surface = () => {
    c.beginPath();
    c.moveTo(0, edge);
    c.lineTo(MID - WIDE, edge);
    c.lineTo(MID, middle);
    c.lineTo(MID + WIDE, edge);
    c.lineTo(W, edge);
  };
  c.save();
  c.clip(new Path2D(bulb));
  c.save();
  surface();
  c.lineTo(W, to);
  c.lineTo(0, to);
  c.closePath();
  c.clip();
  c.fillStyle = RED;
  c.fillRect(0, 0, W, H);
  c.fillStyle = DRIED;
  c.fillRect(MID, 0, W, H);
  c.fillStyle = BLACK;
  for (const s of CHIPS) c.fillRect(s.x, s.y, 1.6, 0.8);
  c.restore();
  surface();
  c.strokeStyle = WHITE;
  c.lineWidth = 1.2;
  c.stroke();
  c.restore();
}

export function drawNoir(c: CanvasRenderingContext2D, { upper, lower, falling, time, pace }: Moment) {
  c.clearRect(0, 0, W, H);
  snow(c, time);
  c.fillStyle = BLACK;
  c.fill(new Path2D(GLASS.upper));
  c.fill(new Path2D(GLASS.lower));

  if (upper > 0.002) {
    const surface = NECK - GLASS.reach(upper * FULL) * TALL;
    // The middle sinks first, as it does in a real one.
    const dip = upper < 1 ? Math.min(22, (NECK - surface) * 0.45) : 0;
    heap(c, GLASS.upper, surface, surface + dip, NECK);
  }
  const floor = NECK + TALL;
  let landing = floor;
  if (lower > 0.0005) {
    const edge = NECK + GLASS.reach(1 - lower * FULL) * TALL;
    landing = Math.max(NECK + 14, edge - Math.min(28, (floor - edge) * 0.7 + 3));
    heap(c, GLASS.lower, edge, landing, floor);
  }
  if (!falling) return;

  const top = falling === "pour" ? NECK - TALL : NECK - 2;
  const drop = landing - top;
  const held = 1 - pace;
  // As time stops, the stream comes apart into its grains.
  c.globalAlpha = 1 - held * 0.75;
  c.fillStyle = RED;
  c.fillRect(MID - 0.9, top, 1.8, drop);
  c.globalAlpha = 1;
  GRAINS.forEach((g, i) => {
    const p = (g.start + time * g.speed * (150 / Math.max(60, drop))) % 1;
    const y = top + drop * p ** 1.7;
    const room = Math.abs(y - NECK) < 12 ? 1.6 : 5;
    const x = MID + g.drift * room * (0.35 + p * 0.65);
    c.fillStyle = g.bright ? WHITE : "#e8323b";
    c.fillRect(x - g.size / 2, y, g.size, g.size * (1.4 + pace * 1.6));
    if (held === 0 || i % 7 !== 0 || Math.abs(y - NECK) < 18 || y > landing - 4) return;
    for (let ring = 1; ring <= 3; ring++) {
      c.strokeStyle = `rgba(233, 231, 224, ${(held * 0.75) / ring})`;
      c.lineWidth = 0.7;
      c.beginPath();
      c.ellipse(x, y - ring * 4, 1.4 + ring * 1.5, 0.6 + ring * 0.5, 0, 0, Math.PI * 2);
      c.stroke();
    }
  });
  // A few grains jump where the stream lands.
  for (const g of GRAINS.slice(0, 16)) {
    const p = (g.start + time * g.speed * 1.4) % 1;
    c.fillStyle = `rgba(233, 231, 224, ${1 - p})`;
    c.fillRect(MID + g.drift * 20 * p, landing - 13 * Math.sin(p * Math.PI) * (g.bright ? 1 : 0.6), 1.2, 1.2);
  }
}

/** Behind the snow: the night sky, the moon and the roofs. */
export function NoirBack() {
  return (
    <svg viewBox={`0 0 ${W} ${H}`}>
      <path d={`M0 0h${W}v${H}H0z`} fill="#243240" />
      <circle cx="104" cy="140" r="80" fill="#a7b3bd" />
      <path d="M0 214h14v-26h18v12h10v-34h6v-10h4v10h8v40h16v-14h20v22h18v-30h8v-8h12v8h6v26h14v-42h20v22h10v-12h16v120H0z" fill="#0c1117" />
      {/* a water tower, and the windows still lit */}
      <path d="M17 188l1-12h-3v-11l8-6 8 6v11h-3l1 12h-3l-1-12h-4l-1 12z" fill="#0c1117" />
      <path d="M18 196h3v5h-3zM24 208h3v5h-3zM4 222h3v5H4zM162 176h3v5h-3zM168 190h3v5h-3zM188 186h3v5h-3zM180 206h3v5h-3zM192 222h3v5h-3z" fill="#d3d1c8" />
      {/* the ledge the hourglass stands on */}
      <path d="M0 277 200 270v30H0z" fill={BLACK} />
      <path d="M0 277 200 270v5L0 283z" fill="#d5dadd" />
    </svg>
  );
}

/** Drawn over the sand: the glass, its caps and the light on them. */
export function NoirFrame() {
  return (
    <svg viewBox={`0 0 ${W} ${H}`}>
      <g fill="none" stroke={WHITE} strokeWidth="1.8">
        <path d={GLASS.upper} />
        <path d={GLASS.lower} />
      </g>
      <g fill={WHITE} fillOpacity="0.85">
        <path d="M44 54h7v20l-7 8zM44 228l7-6v24h-7z" />
      </g>
      <g fill={BLACK} stroke={WHITE} strokeWidth="1.6">
        <path d="M30 21 168 16l4 23H28z" />
        <path d="M28 261h144l-4 22-136 4z" />
        <path d="M88 146l24-2v11l-24 1z" />
      </g>
      <path d="M30 21l15-.5L41 39H28zM28 261h13l5 25.6-14 .4z" fill={WHITE} />
    </svg>
  );
}
