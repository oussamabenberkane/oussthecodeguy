// Turns a rendered reel into the site's files: the video small enough for the
// page, its first frame, and the 1200x630 link preview (three moments of it).
//   node scripts/reel/publish.mjs fr master.mp4
// The number in the names is the one in src/lib/reel.ts.
import { execFile } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import sharp from "sharp";

const [lang, master] = process.argv.slice(2);
if (!["fr", "en", "ar"].includes(lang) || !master) throw new Error("Give a language and a rendered reel");
const VERSION = 3;
const out = join(dirname(fileURLToPath(import.meta.url)), "../../public");
mkdirSync(join(out, "reel"), { recursive: true });

const ffmpeg = (...args) => promisify(execFile)("ffmpeg", ["-nostdin", "-v", "error", "-y", ...args], { encoding: "buffer", maxBuffer: 64 << 20 });
const frame = async (t) => (await ffmpeg("-ss", String(t), "-i", master, "-frames:v", "1", "-c:v", "png", "-f", "image2pipe", "-")).stdout;

const H = 630, W = Math.round((H * 9) / 16), GAP = 24;
const [first, ...rest] = await Promise.all([
  ...[0, 7.3, 16.6].map(frame),
  ffmpeg("-i", master, "-c:v", "libx264", "-preset", "slow", "-tune", "animation", "-crf", "25", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", join(out, `reel/reel-${lang}-${VERSION}.mp4`)),
]);
const strips = await Promise.all([first, ...rest.slice(0, 2)].map((png) => sharp(png).resize(W, H).toBuffer()));
const left = Math.round((1200 - 3 * W - 2 * GAP) / 2);
await Promise.all([
  sharp(first).resize(810).jpeg({ quality: 80, mozjpeg: true }).toFile(join(out, `reel/reel-${lang}-${VERSION}.jpg`)),
  sharp({ create: { width: 1200, height: H, channels: 3, background: "#031627" } })
    .composite(strips.map((input, i) => ({ input, left: left + i * (W + GAP), top: 0 })))
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(join(out, `og/reel-${lang}.jpg`)),
]);
