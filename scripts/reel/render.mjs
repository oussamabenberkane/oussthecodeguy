// Renders the vertical reel of /reel from scene.html, in one language.
// Needs ffmpeg, a graphics card, a connection (three.js and the fonts), and
// Playwright with its full Chromium from any project that has it:
//   PLAYWRIGHT=/path/to/node_modules/playwright node scripts/reel/render.mjs fr out.mp4
//   ... render.mjs fr stills 0,6,12 [folder]   writes fr_<seconds>.jpg
//   ... render.mjs fr check                    looks for words that collide
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");
const [lang, out, times, folder = "."] = process.argv.slice(2);
if (!["fr", "en", "ar"].includes(lang) || !out) throw new Error("Give a language and an output file, or: stills 0,6,12, or: check");
const FPS = 30;
const here = dirname(fileURLToPath(import.meta.url));

// The moments of the real product clips that the reel shows, as pictures.
const clips = process.env.CLIPS ?? join(here, "../../public/projects");
const cap = process.env.CAP ?? join(tmpdir(), "reel-cap");
const SHOTS = [
  // [name, clip, first second, speed, crop w:h:x:y, size]
  ["voteer", "voteer.mp4", 8.42, 0.5, "912:592:10:0", "1368:888"],
  ["wedey", "wedey-window.mp4", 15.72, 1, "697:560:492:34", "1424:1144"],
  ["sila", "sila.mp4", 8.6, 1.6, "1500:1007:330:40", "1368:918"],
];
if (!existsSync(join(cap, "sila-45.jpg"))) {
  mkdirSync(cap, { recursive: true });
  for (const [name, file, from, speed, crop, size] of SHOTS) {
    execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", String(from), "-i", join(clips, file),
      "-vf", `setpts=(PTS-STARTPTS)/${speed},fps=${FPS},crop=${crop},scale=${size}:flags=lanczos`, "-frames:v", "45", "-q:v", "2", join(cap, `${name}-%02d.jpg`)]);
  }
}

async function open() {
  const browser = await chromium.launch({ channel: "chromium", args: ["--ignore-gpu-blocklist", "--enable-gpu", "--allow-file-access-from-files"] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on("pageerror", (error) => console.error("page:", error.message));
  page.on("console", (message) => message.type() === "error" && console.error("console:", message.text()));
  const url = pathToFileURL(join(here, "scene.html"));
  url.search = new URLSearchParams({ lang, cap: pathToFileURL(cap).href, ...(process.env.SUB && { sub: process.env.SUB }) });
  await page.goto(url.href);
  await page.waitForFunction(() => window.ready);
  const ready = await page.evaluate(() => window.init());
  if (!ready.font) throw new Error("A font did not load");
  if (ready.error) throw new Error(`WebGL error ${ready.error}`);
  return { page, ready };
}

// A frame depends only on its time, so several browsers can draw at once.
const video = out !== "stills" && out !== "check";
const tabs = await Promise.all(Array.from({ length: video ? Number(process.env.TABS ?? 3) : 1 }, open));
const pages = tabs.map((tab) => tab.page);
const [page] = pages;

if (out === "check") {
  const found = await page.evaluate(() => Array.from({ length: window.DUR * 30 }, (_, i) => window.faults(i / 30)).flat());
  console.log(lang, found.length ? found.join("\n") : `no collisions in ${await page.evaluate("window.looked")} headlines looked at`);
  process.exitCode = found.length ? 1 : 0;
} else if (out === "stills") {
  console.log(tabs[0].ready);
  mkdirSync(folder, { recursive: true });
  for (const t of times.split(",")) {
    await page.evaluate((s) => window.render(s), Number(t));
    await page.screenshot({ path: join(folder, `${lang}_${t}.jpg`), type: "jpeg", quality: 92 });
  }
} else {
  // First a fast master, so the browsers never wait for the encoder, then the file.
  const master = join(tmpdir(), `reel-master-${process.pid}.mp4`);
  const run = (args, stdin = "ignore") => {
    const child = spawn("ffmpeg", ["-v", "error", "-y", ...args], { stdio: [stdin, "inherit", "inherit"] });
    return { stdin: child.stdin, done: new Promise((resolve, reject) => child.on("close", (code) => (code ? reject(new Error("ffmpeg failed")) : resolve()))) };
  };
  const color = ["-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
  const ffmpeg = run([
    "-f", "image2pipe", "-framerate", String(FPS), "-i", "-", "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p",
    "-c:v", "libx264", "-preset", "ultrafast", "-crf", "8", ...color, master,
  ], "pipe");
  const frames = (await page.evaluate("DUR")) * FPS;
  for (let i = 0; i < frames; i += pages.length) {
    const batch = await Promise.all(
      pages.slice(0, frames - i).map(async (tab, j) => {
        await tab.evaluate((t) => window.render(t), (i + j) / FPS);
        return tab.screenshot({ type: "jpeg", quality: 97 });
      }),
    );
    for (const frame of batch) {
      if (!ffmpeg.stdin.write(frame)) await new Promise((resolve) => ffmpeg.stdin.once("drain", resolve));
    }
  }
  ffmpeg.stdin.end();
  await ffmpeg.done;
  await run(["-i", master, "-i", join(here, "music.m4a"), "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "slow", "-tune", "animation",
    "-crf", process.env.CRF ?? "20", ...color, "-c:a", "copy", "-shortest", "-movflags", "+faststart", out]).done;
  rmSync(master);
}
// Closing can hang for minutes after heavy WebGL; leaving ends the browsers too.
await Promise.race([Promise.all(pages.map((tab) => tab.context().browser().close())), new Promise((resolve) => setTimeout(resolve, 2000))]);
process.exit();
