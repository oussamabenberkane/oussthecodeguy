// Renders the thesis video from scene.html. Needs ffmpeg, a graphics card, and
// Playwright with its full Chromium from any project that has it:
//   PLAYWRIGHT=/path/to/node_modules/playwright node scripts/thesis-video/render.mjs out.mp4
//   ... render.mjs stills 0,6,12 [folder]   writes still_<seconds>.jpg
import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");
const [out, times, folder = "."] = process.argv.slice(2);
if (!out) throw new Error("Give an output file, or: stills 0,6,12");
const FPS = 30;

// Vulkan compiles the big shaders in seconds; Direct3D takes over a minute.
async function open() {
  const browser = await chromium.launch({ channel: "chromium", args: ["--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=vulkan"] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (error) => console.error("page:", error.message));
  page.on("console", (message) => message.type() === "error" && console.error("console:", message.text()));
  await page.goto(new URL("scene.html", import.meta.url).href);
  const ready = await page.evaluate(() => window.init());
  if (!ready.font) throw new Error("The font did not load");
  if (ready.error) throw new Error(`WebGL error ${ready.error}`);
  if (out === "stills") console.log(ready);
  return page;
}

// A frame depends only on its time, so several browsers can draw at once.
const pages = await Promise.all(Array.from({ length: out === "stills" ? 1 : 4 }, open));
const [page] = pages;

if (out === "stills") {
  for (const t of times.split(",")) {
    await page.evaluate((s) => window.render(s), Number(t));
    await page.screenshot({ path: join(folder, `still_${t}.jpg`), type: "jpeg", quality: 95 });
  }
} else {
  // First a fast master, so the browsers never wait for the encoder, then the
  // small file. Moving points are hard to compress: the light denoise halves it.
  const master = join(tmpdir(), `thesis-master-${process.pid}.mp4`);
  const run = (args, stdin = "ignore") => {
    const child = spawn("ffmpeg", ["-v", "error", "-y", ...args], { stdio: [stdin, "inherit", "inherit"] });
    return { stdin: child.stdin, done: new Promise((resolve, reject) => child.on("close", (code) => (code ? reject(new Error("ffmpeg failed")) : resolve()))) };
  };
  const color = ["-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
  const ffmpeg = run([
    "-f", "image2pipe", "-framerate", String(FPS), "-i", "-", "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p",
    "-c:v", "libx264", "-preset", "ultrafast", "-crf", "10", ...color, master,
  ], "pipe");
  const frames = (await page.evaluate("DUR")) * FPS;
  for (let i = 0; i < frames; i += pages.length) {
    const batch = await Promise.all(
      pages.slice(0, frames - i).map(async (tab, j) => {
        await tab.evaluate((t) => window.render(t), (i + j) / FPS);
        return tab.screenshot({ type: "jpeg", quality: 98 });
      }),
    );
    for (const frame of batch) {
      if (!ffmpeg.stdin.write(frame)) await new Promise((resolve) => ffmpeg.stdin.once("drain", resolve));
    }
  }
  ffmpeg.stdin.end();
  await ffmpeg.done;
  await run(["-i", master, "-vf", "hqdn3d=3:3:8:8", "-c:v", "libx264", "-preset", "slow", "-tune", "animation", "-crf", "36", ...color, "-movflags", "+faststart", "-an", out]).done;
  rmSync(master);
}
await Promise.all(pages.map((tab) => tab.context().browser().close()));
