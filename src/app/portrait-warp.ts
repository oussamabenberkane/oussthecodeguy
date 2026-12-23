// Coordinates in the original office photograph. Keep both the texture sample
// and the on-page overlay in this space, independent of the responsive crop.
const photo = { width: 1672, height: 941 };
const crop = { x: 1126, y: 172, width: 248, height: 288 };
export const faceBounds = {
  left: `${100 * crop.x / photo.width}%`,
  top: `${100 * crop.y / photo.height}%`,
  width: `${100 * crop.width / photo.width}%`,
  height: `${100 * crop.height / photo.height}%`,
};

// Forehead to chin. Each row pins the skin at the outer contours.
// y, left pin, open left edge, closed seam, open right edge, right pin
const landmarks = [
  [181, 1261, 1288, 1288, 1288, 1320],
  [192, 1254, 1268, 1284, 1310, 1329],
  [219, 1228, 1242, 1278, 1321, 1333],
  [241, 1190, 1210, 1270, 1324, 1337],
  [264, 1157, 1180, 1267, 1333, 1351],
  [286, 1142, 1164, 1263, 1344, 1360],
  [319, 1138, 1155, 1260, 1342, 1360],
  [352, 1139, 1159, 1252, 1332, 1350],
  [382, 1146, 1172, 1248, 1315, 1336],
  [415, 1173, 1198, 1241, 1294, 1317],
  [435, 1203, 1220, 1237, 1270, 1292],
  [445, 1220, 1239, 1239, 1239, 1272],
];

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

const start = landmarks[0][0];
const end = landmarks[landmarks.length - 1][0];
const rows = Array.from({ length: end - start }, (_, i) => {
  const y = start + i;
  const index = landmarks.findIndex(row => row[0] > y);
  const a = landmarks[index - 1], b = landmarks[index];
  const t = (y - a[0]) / (b[0] - a[0]);
  const [, left, l, seam, r, right] = a.map((v, k) => v + (b[k] - v) * t - crop.x);
  const ripple = Math.sin(y * .19) * 1.35 + Math.sin(y * .47) * .52 + Math.sin(y * 1.51) * .22;
  const v = 2 * i / (end - start) - 1;
  return { y: y - crop.y, left, l, seam, r, right, ripple, v };
});

function sample(image: HTMLImageElement, width: number, height: number, face = false) {
  const buffer = document.createElement("canvas");
  buffer.width = width;
  buffer.height = height;
  const ctx = buffer.getContext("2d")!;
  if (face) {
    ctx.drawImage(image, -crop.x, -crop.y, photo.width, photo.height);
  } else if (image.naturalWidth) {
    ctx.drawImage(image, 0, 0, width, height);
  }
  return ctx.getImageData(0, 0, width, height).data;
}

export function createWarp(canvas: HTMLCanvasElement, image: HTMLImageElement, texture: HTMLImageElement) {
  const { width, height } = crop;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const frame = ctx.createImageData(width, height);
  const pixels = frame.data;
  const skin = sample(image, width, height, true);
  const wall = sample(texture, 320, 320);

  return (time: number) => {
    pixels.fill(0);
    for (const { y, left, l, seam, r, right, ripple, v } of rows) {
      // Start at the bridge of the nose. The cheek on the lit side lags
      // slightly, then both folds recoil as tension releases.
      const phase = time - .29 * Math.abs(v) - .023 * Math.sin(y * .1);
      const part = .09 * smooth(phase / .22) + .91 * smooth((phase - .16) / .45);
      if (!part) continue;
      const strain = Math.sin(part * Math.PI);
      const pull = .94 * part + .045 * Math.sin(smooth((phase - .61) / .32) * Math.PI);
      const crease = seam + ripple;
      const x0 = crease + (l - seam) * pull - strain * 3;
      const x1 = crease + (r - seam) * pull - strain * 5 + Math.sin(y * .33) * part;
      const center = (x0 + x1) / 2;
      const radius = (x1 - x0) / 2;
      const stretch = Math.sqrt(1 - v * v) * (1 + .09 * strain);
      const wallRow = Math.round(159 + 157 * v);
      const strength = smooth(radius / 6);
      const fold = 1 + .24 * Math.sin(y * .12 + part * 3) + .1 * ripple;

      for (let x = Math.ceil(left); x < right; x++) {
        const dest = 4 * (y * width + x);
        const side = x < center ? -1 : 1;
        const edge = side < 0 ? x0 : x1;
        const d = (x - edge) * side;
        if (d < 0) {
          // A recessed wall stretches less than the lip and falls into
          // shadow directly beneath the overhang.
          const u = (x - center) / radius * stretch;
          const col = Math.max(0, Math.min(319, Math.round(159 + 157 * u)));
          const src = 4 * (wallRow * 320 + col);
          const light = (.26 + .96 * smooth(-d / 6)) * strength;
          pixels[dest] = 6 + wall[src] * light;
          pixels[dest + 1] = 2 + wall[src + 1] * light;
          pixels[dest + 2] = 4 + wall[src + 2] * light;
          pixels[dest + 3] = 255 * smooth(radius / 1.5);
          continue;
        }

        // Inverse displacement with zero slope at the pinned contour.
        // Let features roll under the edge rather than compress to a line.
        const span = side < 0 ? edge - left : right - edge;
        const weight = (1 - d / span) ** 2;
        const dx = (crease - edge) * weight * (1 - .74 * part * part);
        const dy = (v * 14 + 3 * side) * strain * weight;
        const sx = x + dx, sy = y - dy;
        const src = 4 * (Math.floor(sy) * width + Math.floor(sx));
        const fx = sx % 1, fy = sy % 1;
        // The skin rolls away from the window light on the right.
        const depth = d / fold;
        const shade = 1 - strength * (.68 * (1 - smooth(depth / 10)) + .28 * weight);
        const glint = strength * (side > 0 ? 32 : 25) * (1 - smooth(Math.abs(depth - 9) / 5));
        for (let c = 0; c < 3; c++) {
          const top = src + c, bottom = top + width * 4;
          const a = skin[top] + (skin[top + 4] - skin[top]) * fx;
          const b = skin[bottom] + (skin[bottom + 4] - skin[bottom]) * fx;
          const bounce = strength * weight * (c === 0 ? 44 : 5);
          pixels[dest + c] = (a + (b - a) * fy) * shade + glint * (1 - c * .24) + bounce;
        }
        pixels[dest + 3] = 255 * smooth((span - d) / 7) * strength;
      }
    }
    ctx.putImageData(frame, 0, 0);
  };
}
