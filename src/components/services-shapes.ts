/** Point clouds for the services stage. Every particle belongs to all five shapes. */

export type Vec3 = [number, number, number];
export type Shape = {
  /** xyz = start, w = arc height over a sphere (> 0), endless loop (< 0) or plain (0). */
  start: Float32Array;
  /** xyz = where the particle travels to, w = tone: 0-1 steel, 1-2 turning lime. */
  end: Float32Array;
};

const TAU = Math.PI * 2;
const GLOBE = 1.42;

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Collects particles, then turns whatever is left over into drifting dust. */
function cloud(count: number, seed: number) {
  const start = new Float32Array(count * 4);
  const end = new Float32Array(count * 4);
  const rnd = random(seed);
  let i = 0;
  const add = (p: Vec3, tone: number, to: Vec3 = p, arc = 0) => {
    if (i >= count) return;
    start.set([p[0], p[1], p[2], arc], i * 4);
    end.set([to[0], to[1], to[2], tone], i * 4);
    i++;
  };
  /** n particles spread along a segment, optionally travelling down it. */
  const line = (a: Vec3, b: Vec3, n: number, tone: number, flow = false) => {
    for (let k = 0; k < n; k++) {
      if (flow) add(a, tone, b);
      else add(lerp(a, b, (k + rnd() * 0.6) / n), tone);
    }
  };
  /** Rectangle lying flat in xz. */
  const rect = (x: number, y: number, z: number, w: number, d: number, n: number, tone: number, fill = false) => {
    if (fill) {
      for (let k = 0; k < n; k++) add([x + rnd() * w, y, z + rnd() * d], tone);
      return;
    }
    const side = n / (2 * (w + d));
    line([x, y, z], [x + w, y, z], Math.round(side * w), tone);
    line([x, y, z + d], [x + w, y, z + d], Math.round(side * w), tone);
    line([x, y, z], [x, y, z + d], Math.round(side * d), tone);
    line([x + w, y, z], [x + w, y, z + d], Math.round(side * d), tone);
  };
  const ring = (c: Vec3, r: number, n: number, tone: number) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      add([c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r], tone);
    }
  };
  const ball = (c: Vec3, r: number, n: number, tone: number) => {
    for (let k = 0; k < n; k++) {
      const y = 1 - (2 * (k + 0.5)) / n;
      const s = Math.sqrt(1 - y * y);
      const a = k * 2.39996;
      add([c[0] + Math.cos(a) * s * r, c[1] + y * r, c[2] + Math.sin(a) * s * r], tone);
    }
  };
  const box = (c: Vec3, w: number, h: number, d: number, n: number, tone: number) => {
    const [x, y, z] = [c[0] - w / 2, c[1] - h / 2, c[2] - d / 2];
    const side = n / (4 * (w + h + d));
    rect(x, y, z, w, d, side * 2 * (w + d), tone);
    rect(x, y + h, z, w, d, side * 2 * (w + d), tone);
    for (const [px, pz] of [[x, z], [x + w, z], [x, z + d], [x + w, z + d]])
      line([px, y, pz], [px, y + h, pz], Math.round(side * h), tone);
  };
  const finish = (): Shape => {
    while (i < count) {
      const r = 2 + rnd() * 2.6;
      const y = rnd() * 2 - 1;
      const s = Math.sqrt(1 - y * y);
      const a = rnd() * TAU;
      add([Math.cos(a) * s * r, y * r * 0.7, Math.sin(a) * s * r], 0.1 + rnd() * 0.25);
    }
    return { start, end };
  };
  return { add, line, rect, ring, ball, box, finish, rnd, left: () => count - i };
}

/* ------------------------------------------------------------------ globe */

// Rough coastlines, [longitude, latitude].
const land = [
  // Africa, Madagascar
  [-17,15,-16,21,-10,29,-6,35.8,3,37,10,37.3,11,33.5,20,31,25,32,32,31,35,28,37,22,43,12,51,12,48,5,41,-2,39,-8,40,-15,35,-20,33,-27,27,-34,18,-34.5,15,-27,12,-17,13,-8,9,-1,9,4,4,6.3,-8,4.4,-13,8],
  [44,-17,49,-12.5,50,-16,47,-25,44,-24],
  // Europe and Asia
  [-9,37,-9,43,-2,43.5,-1.5,46,-4.5,48.4,2,51,8,54,8,57,11,56,10,54,14,54,20,55,22,58,29,60,22,60.5,22,63,25,65.5,21,65,17,61,19,59.5,16,56.5,12.5,56,11,59,6,58,5,61.5,12,66,20,70,28,71,41,67,44,66,44,68.5,54,68.5,68,69,73,72,81,73,104,77.5,113,74,130,71.5,150,72,170,70,180,69,180,65,178,62.5,163,59,162,54,157,51,156,57,163,62,155,59.5,142,59,136,54.5,141,52.5,140,48,132,43,128,40,129.3,36,126.5,34.5,126,38,121.5,40,118,39,122,37,119,35,122,31,120,26,114,22.3,108,21.5,106,19,109,13,105,8.7,100.5,13.3,99.5,10,103.5,1.5,101,3,98,8.5,98,16,94,16,91,22.5,87,21.5,80,15.5,80,11,77.5,8,73,17,72.5,21,67,24.5,57,25.5,50,30,48,30,51,25,56.3,26,59.8,22.5,55,17.5,45,13,43,15,39,21,35,28,34.5,31.5,36,36.5,31,36.5,27.5,37,26.5,40,33,42,41,41.5,37,45,39,47,33,46,31,46.5,28,43.5,28,41,23.5,40.5,24,38,22.5,36.5,19.5,41,13.5,45.5,12.5,44,18.5,40,16,38,15.5,40,10.5,43,8.5,44.3,3,43.2,3,42,0,40,0,38.5,-2,36.8,-5.5,36],
  // Great Britain, Ireland, Iceland, Japan
  [-5.5,50,1.4,51.2,0,53,-2,56,-3,58.6,-6,57,-4.5,54,-4.5,52],
  [-10,52,-6,52.2,-6,55,-10,54],
  [-24,65.5,-14,65,-19,63.4],
  [130.5,31.5,135,33.7,140.5,35.5,142,39.5,145,43.5,141.8,45.3,140,42,139.5,38.5,133,35.5,130,33.5],
  // North America, Baffin, Greenland
  [-168,66,-156,71,-128,70,-115,68,-95,68,-82,68,-87,64,-94,60,-92,57,-82,55,-80,51.5,-78.5,55,-77,62,-70,61,-64,59,-56,52.5,-66,50,-64.5,47,-61,46,-66,44,-70,43.5,-70,41.7,-74,40.5,-76,35,-81,31,-80,25.5,-82.5,28,-84,30,-90,29.5,-97,27.5,-97.5,21.5,-94.5,18.2,-91,18.8,-90,21.2,-87,21.3,-88,16,-83.5,15,-83.5,10.5,-79,9.3,-77.5,8,-82,8,-87,12.8,-94,16,-105,20,-109.5,26,-114.5,31.5,-109.8,23,-117,32.7,-122.5,37,-124.3,43,-123,49,-130,54.5,-138,59,-150,60.5,-162,55,-158,58.5,-166,61.5],
  [-80,73,-62,66.5,-66,62,-78,65,-90,73],
  [-55,60,-43,60,-22,70,-18,80,-35,83.3,-60,82,-70,77,-54,70],
  // South America
  [-77.5,8,-72,12,-62,10.5,-51,4.5,-50,0,-35,-5.5,-39,-15,-41,-22,-48,-26,-53,-34,-58,-35,-62,-39,-65,-43,-66,-48,-69,-52,-68,-55,-74,-52,-75,-46,-73,-38,-70.5,-19,-76,-14,-81,-5,-80,1,-77.5,4],
  // Oceania
  [114,-22,122,-18,129,-15,136,-12,140,-17.5,142.5,-11,146,-19,153,-26,150,-37.5,144,-38.5,138,-34,131,-31.5,124,-33.5,115,-34],
  [172.7,-34.5,178.5,-37.7,175,-41.5,168,-46.6,166.5,-46,172,-41],
  [95,5.5,104,-2,106,-6,101,-2],
  [109,1.5,117,7,118,1,115,-4,110,-3],
  [105,-6.5,114.5,-7.5,114.5,-8.7,106,-7.5],
  [131,-1,141,-2.7,150.5,-10.5,143,-9,138,-8],
];
const caspian = [47,45,53,46,53,41,54,37,49,37.5,49,41];

function inside(ring: number[], lon: number, lat: number) {
  let hit = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const yi = ring[i + 1], yj = ring[j + 1];
    if (yi > lat !== yj > lat && lon < ((ring[j] - ring[i]) * (lat - yi)) / (yj - yi) + ring[i])
      hit = !hit;
  }
  return hit;
}

function place(lon: number, lat: number, r = GLOBE): Vec3 {
  const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180;
  return [Math.cos(b) * Math.sin(a) * r, Math.sin(b) * r, Math.cos(b) * Math.cos(a) * r];
}

const home = place(5.06, 36.75);
const cities = ([[-0.1, 51.5], [46.7, 24.7], [-73.6, 45.5], [103.8, 1.3], [2.3, 48.9], [3.4, 6.5], [55.3, 25.2], [-46.6, -23.5]] as const)
  .map(([lon, lat]) => place(lon, lat));
const lift = (to: Vec3) => 0.12 + 0.24 * Math.hypot(to[0] - home[0], to[1] - home[1], to[2] - home[2]);

function globe(count: number) {
  const c = cloud(count, 1);
  cities.forEach((city) => {
    for (let k = 0; k < count * 0.006; k++) c.add(home, 1.7, city, lift(city));
    c.ball(city, 0.022, 14, 1.3);
  });
  c.ball(home, 0.035, 60, 2);
  // An even lattice keeps the continents crisp; the sea only gets every ninth dot.
  const lattice = Math.round(count * 1.75);
  for (let k = 0; k < lattice; k++) {
    const y = 1 - (2 * (k + 0.5)) / lattice;
    const lat = (Math.asin(y) * 180) / Math.PI;
    const lon = (((k * 137.50776) % 360) + 360) % 360 - 180;
    const solid = land.some((ring) => inside(ring, lon, lat)) && !inside(caspian, lon, lat);
    if (solid) c.add(place(lon, lat), 0.62 + c.rnd() * 0.38);
    else if (k % 9 === 0) c.add(place(lon, lat), 0.2);
  }
  return c.finish();
}

/* ------------------------------------------------------------------ stack */

const floors = [1.08, 0.06, -1.02];

function stack(count: number) {
  const c = cloud(count, 2);
  const n = (share: number) => Math.round(count * share);
  const [ui, api, db] = floors;
  for (const y of floors) {
    c.rect(-1.3, y, -0.85, 2.6, 1.7, n(0.045), 0.9);
    c.rect(-1.3, y - 0.07, -0.85, 2.6, 1.7, n(0.025), 0.45);
    c.rect(-1.3, y - 0.035, -0.85, 2.6, 1.7, n(0.035), 0.16, true);
  }
  // Interface: a page with its bar, a headline, a button and three cards.
  c.line([-1.3, ui, -0.62], [1.3, ui, -0.62], n(0.015), 0.8);
  for (const x of [-1.18, -1.08, -0.98]) c.ball([x, ui, -0.735], 0.02, 14, 1.4);
  c.rect(-1.1, ui, -0.44, 1.1, 0.1, n(0.025), 0.95, true);
  c.rect(-1.1, ui, -0.26, 0.75, 0.06, n(0.012), 0.6, true);
  c.rect(-1.1, ui, -0.08, 0.42, 0.14, n(0.022), 2, true);
  c.rect(0.3, ui, -0.46, 0.8, 0.54, n(0.04), 0.5, true);
  for (const x of [-1.1, -0.34, 0.42]) {
    c.rect(x, ui, 0.24, 0.68, 0.44, n(0.017), 0.8);
    c.rect(x + 0.08, ui, 0.33, 0.36, 0.05, n(0.005), 0.8, true);
  }
  // Application: lines of code, a few of them lit.
  const code = [[0, 0.7, 1], [0.18, 1.1, 0], [0.18, 0.5, 0], [0.36, 1.2, 1], [0.36, 0.8, 0], [0.18, 0.95, 0], [0, 0.3, 1]];
  code.forEach(([indent, width, lit], k) => {
    const z = -0.66 + k * 0.21;
    c.rect(-1.1 + indent, api, z, width, 0.05, n(0.009), lit ? 1.7 : 0.85, true);
    if (k % 2) c.rect(-1 + indent + width, api, z, 0.4, 0.05, n(0.004), 0.5, true);
  });
  // Data: three cylinders.
  for (const x of [-0.8, 0, 0.8])
    for (let k = 0; k < 4; k++) c.ring([x, db + k * 0.12, 0], 0.3, n(0.008), k === 3 ? 1.6 : 0.85);
  for (const [x, z] of [[-1, 0.6], [0, -0.6], [1, 0.5]]) {
    c.line([x, ui, z], [x, db, z], n(0.008), 1.6, true);
    c.line([x + 0.08, db, z], [x + 0.08, ui, z], n(0.008), 0.9, true);
  }
  return c.finish();
}

/* ---------------------------------------------------------------- network */

const layers = [4, 7, 7, 3].map((size, i) =>
  Array.from({ length: size }, (_, k): Vec3 => {
    const a = (k / size) * TAU + i * 0.55;
    const r = size > 4 ? 1.08 : 0.72;
    return [-1.75 + i * 1.166, Math.sin(a) * r, Math.cos(a) * r];
  }),
);

function network(count: number) {
  const c = cloud(count, 3);
  const edges = layers.slice(1).flatMap((next, i) =>
    layers[i].flatMap((a) => next.map((b) => [a, b])),
  );
  layers.forEach((layer, i) =>
    layer.forEach((node) => {
      const io = i === 0 || i === 3;
      c.ball(node, io ? 0.1 : 0.08, Math.round(count * 0.0075), io ? 1.8 : 1);
    }),
  );
  for (const [a, b] of edges) {
    c.line(a, b, Math.round(count * 0.0042), 0.3);
    c.line(a, b, Math.round(count * 0.0013), 1.7, true);
  }
  return c.finish();
}

/* ------------------------------------------------------------------ cloud */

const gateway: Vec3 = [-1.75, -0.75, 0];
const database: Vec3 = [1.75, -0.75, 0];
const services = [-1.1, 0, 1.1].map((z): Vec3 => [0, -0.75, z]);

function servers(count: number) {
  const c = cloud(count, 4);
  const n = (share: number) => Math.round(count * share);
  const rack = (p: Vec3, units: number, share: number, tone: number) => {
    for (let k = 0; k < units; k++) {
      const y = p[1] - 0.1 + k * 0.22;
      c.box([p[0], y, p[2]], 0.52, 0.16, 0.52, n(share / units), tone);
      if (tone > 0.5) c.ball([p[0] + 0.18, y, p[2] + 0.27], 0.02, 16, 2);
    }
  };
  rack(gateway, 1, 0.022, 1);
  services.forEach((p) => rack(p, 3, 0.06, 0.95));
  for (let k = 0; k < 4; k++) c.ring([database[0], database[1] - 0.18 + k * 0.14, 0], 0.32, n(0.009), k === 3 ? 1.7 : 0.9);
  services.forEach((p) => {
    c.line(gateway, p, n(0.008), 0.4);
    c.line(p, database, n(0.008), 0.4);
    c.line(gateway, p, n(0.004), 1.8, true);
    c.line(p, database, n(0.004), 1.8, true);
  });
  c.rect(-2.5, -0.95, -1.9, 5, 3.8, n(0.05), 0.16, true);
  // The cloud itself: only the outer skin of overlapping spheres.
  const puffs: [number, number, number, number][] = [
    [-0.95, 0.95, 0, 0.42], [-0.35, 1.2, 0.05, 0.56], [0.38, 1.12, -0.05, 0.5], [0.95, 0.93, 0, 0.38], [0, 0.95, 0.2, 0.46],
  ];
  const skin = n(0.36);
  for (let k = 0; k < skin; k++) {
    const [x, y, z, r] = puffs[k % puffs.length];
    const v = c.rnd() * 2 - 1, s = Math.sqrt(1 - v * v), a = c.rnd() * TAU;
    const p: Vec3 = [x + Math.cos(a) * s * r, Math.max(0.74, y + v * r), z + Math.sin(a) * s * r];
    if (puffs.some(([qx, qy, qz, qr]) => Math.hypot(p[0] - qx, p[1] - qy, p[2] - qz) < qr * 0.96)) continue;
    c.add(p, 0.45 + 0.5 * c.rnd());
  }
  services.forEach((p, i) => c.line([(i - 1) * 0.5, 0.74, p[2] * 0.2], [p[0], -0.35, p[2]], n(0.006), 1.4, true));
  return c.finish();
}

/* ------------------------------------------------------------------ orbit */

const orbits = [
  { r: 1.62, tilt: 0.5, roll: 0.1 },
  { r: 1.88, tilt: -0.34, roll: 0.5 },
  { r: 2.14, tilt: 0.22, roll: -0.35 },
];

function orbitPoint(k: number, a: number): Vec3 {
  const { r, tilt, roll } = orbits[k];
  const x = Math.cos(a) * r, z = Math.sin(a) * r, y = z * Math.sin(tilt);
  return [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll), z * Math.cos(tilt)];
}

function signature(count: number) {
  const c = cloud(count, 5);
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 200;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (ctx) {
    ctx.font = "150px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Ouss.", 240, 100, 460);
    const dot = 240 + ctx.measureText("Ouss.").width / 2 - ctx.measureText(".").width;
    const pixels = ctx.getImageData(0, 0, 480, 200).data;
    const filled: number[] = [];
    for (let k = 0; k < 480 * 200; k++) if (pixels[k * 4 + 3] > 128) filled.push(k);
    const total = filled.length ? Math.round(count * 0.5) : 0;
    for (let k = 0; k < total; k++) {
      const at = filled[Math.floor(((k + c.rnd()) / total) * filled.length)];
      const x = (at % 480) + c.rnd(), y = Math.floor(at / 480) + c.rnd();
      c.add([(x - 240) / 165, (100 - y) / 165, (c.rnd() - 0.5) * 0.14], x > dot ? 2 : 0.75 + c.rnd() * 0.25);
    }
  }
  orbits.forEach((_, k) => {
    const n = Math.round(count * 0.06);
    for (let j = 0; j < n; j++)
      c.add(orbitPoint(k, (j / n) * TAU), j % 40 === 0 ? 2 : 0.5, orbitPoint(k, ((j + 1) / n) * TAU), -1);
  });
  return c.finish();
}

export const shapes = [globe, stack, network, servers, signature];

/* --------------------------------------------- labels and the lime signal */

/** Where each scene's captions attach, in scene space. */
export const anchors: Vec3[][] = [
  [home],
  floors.map((y): Vec3 => [1.3, y, 0.85]),
  [[-1.75, -1.02, 0], [0, -1.42, 0], [1.75, -1.02, 0]],
  [[gateway[0], -1.02, 0.3], [0, -1.02, 1.42], [database[0], -1.02, 0.3]],
  [],
];

/** Walks a closed list of stops at an even pace. */
function walk(stops: Vec3[], t: number): Vec3 {
  const at = ((t % stops.length) + stops.length) % stops.length;
  const i = Math.floor(at), f = at - i;
  return lerp(stops[i], stops[(i + 1) % stops.length], f * f * (3 - 2 * f));
}

const request = [0, 1, 2, 3, 2, 1].map((i, k): Vec3 => layers[i][(k * 2) % layers[i].length]);
const drop: Vec3[] = [
  [-0.9, floors[0], -0.01], [0.2, floors[0], 0.4], [0.2, floors[1], 0.4], [-0.4, floors[1], 0],
  [0, floors[2] + 0.36, 0], [0.8, floors[2] + 0.36, 0], [0.9, floors[1], 0.3], [0.7, floors[0], -0.2],
];
const route: Vec3[] = [gateway, services[2], database, services[1], gateway, services[0], database, services[1]];

/** Position of the request that the camera follows through every scene. */
export const signal: ((t: number) => Vec3)[] = [
  (t) => {
    // Out from Béjaïa to a city and home again.
    const trip = t / 1.9;
    const city = cities[Math.floor(trip) % cities.length];
    const f = 0.5 - 0.5 * Math.cos((trip % 1) * TAU);
    const p = lerp(home, city, f);
    const scale = (GLOBE + lift(city) * Math.sin(Math.PI * f)) / Math.hypot(...p);
    return [p[0] * scale, p[1] * scale, p[2] * scale];
  },
  (t) => walk(drop, t * 1.5),
  (t) => walk(request, t * 1.7),
  (t) => walk(route, t * 1.4),
  (t) => orbitPoint(1, t * 1.3),
];
