// Renders the Wedey project video from scene.html, a redesigned app that exists only
// in this video. Needs ffmpeg, and Playwright from any project that has it:
//   PLAYWRIGHT=/path/to/node_modules/playwright node scripts/wedey-video/render.mjs out.mp4
//   ... render.mjs stills 0,6,12   writes still_<seconds>.png to the current folder
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");
const [out, times] = process.argv.slice(2);
if (!out) throw new Error("Give an output file, or: stills 0,6,12");
const FPS = 30;

const logo = readFileSync(new URL("logo.svg", import.meta.url), "utf8").replace(/<\?xml[^>]*>/, "");

async function open() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on("pageerror", (error) => console.error("page:", error.message));
  await page.goto(new URL("scene.html", import.meta.url).href);
  if (!(await page.evaluate((svg) => window.init(svg), logo))) throw new Error("The font did not load");
  return page;
}

// A frame depends only on its time, so several browsers can draw at once.
const pages = await Promise.all(Array.from({ length: out === "stills" ? 1 : 5 }, open));
const [page] = pages;

if (out === "stills") {
  for (const t of times.split(",")) {
    await page.evaluate((s) => window.render(s), Number(t));
    await page.screenshot({ path: `still_${t}.png` });
  }
} else {
  const color = ["-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
  const ffmpeg = spawn("ffmpeg", [
    "-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-",
    "-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p",
    "-c:v", "libx264", "-preset", "veryslow", "-crf", "23", ...color, "-movflags", "+faststart", "-an", out,
  ], { stdio: ["pipe", "inherit", "inherit"] });
  const closed = new Promise((resolve) => ffmpeg.on("close", resolve));
  const frames = (await page.evaluate("DUR")) * FPS;
  for (let i = 0; i < frames; i += pages.length) {
    const batch = await Promise.all(
      pages.slice(0, frames - i).map(async (tab, j) => {
        await tab.evaluate((t) => window.render(t), (i + j) / FPS);
        return tab.screenshot({ type: "png" });
      }),
    );
    for (const frame of batch) {
      if (!ffmpeg.stdin.write(frame)) await new Promise((resolve) => ffmpeg.stdin.once("drain", resolve));
    }
  }
  ffmpeg.stdin.end();
  if (await closed) throw new Error("ffmpeg failed");
}
await Promise.all(pages.map((tab) => tab.context().browser().close()));
