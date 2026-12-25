"use client";

// Runs the footer's WebGL night (bay-scene.ts) behind the whole footer, exactly
// over the drawing in `.foot-bay`. The beam sweeps the bay by itself, follows
// the mouse while it is on the footer, and turns to where someone taps. A click
// changes the colour of the light, and on the sea it sends out ripples too. Loaded only when the footer is near, drawn only
// while it is on screen, and a still picture under reduced motion.

import { useEffect, useRef } from "react";
import { HEIGHT, SEA, WIDTH } from "./bay-shape";
import type { createBay, Place } from "./bay-scene";

const HOLD = 5; // seconds the beam stays where someone tapped
const STILL = 14; // the moment shown when nothing may move

/**
 * The colours of the light, one after the other: the haze in the sky
 * (green, wine, violet), then the lamp and its beam.
 */
const LIGHTS = [
  [0x1b, 0x4a, 0x35, 0xbd, 0xf3, 0x45],
  [0x64, 0x28, 0x3a, 0xff, 0x94, 0x7d],
  [0x4d, 0x30, 0x70, 0xbc, 0xa2, 0xff],
].map((light) => light.map((v) => v / 255));

/** The beam's own path: along the water, from the town to the open sea. */
const sweep = (time: number): [number, number] => [
  790 + 430 * Math.sin(time * 0.21),
  -62 + 34 * Math.sin(time * 0.34 + 1),
];

export default function BayStage() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const foot = canvas.closest("footer")!;
    const drawing = foot.querySelector(".foot-bay")!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let bay: ReturnType<typeof createBay> = null;
    let place: Place | null = null;
    let loading = false, gone = false, visible = false;
    let frame = 0, last = 0, time = STILL, until = 0, next = 0;
    let target: [number, number] | null = null;
    let light = 0;
    const colour = [...LIGHTS[0]];
    const aim = sweep(time);
    const rings = new Float32Array(12).fill(-1); // x, y, age for each of four

    const measure = () => {
      const box = drawing.getBoundingClientRect(), all = canvas.getBoundingClientRect();
      // How `xMidYMid slice` fits the drawing in its box.
      const scale = Math.max(box.width / WIDTH, box.height / HEIGHT);
      const rgb = getComputedStyle(foot, "::before").backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [6, 28, 45];
      place = {
        scale,
        middle: box.left - all.left + box.width / 2,
        horizon: box.top - all.top + box.height / 2 + (SEA - HEIGHT / 2) * scale,
        sky: [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255],
      };
    };

    const tick = (now: number) => {
      frame = 0;
      if (visible && !document.hidden) paint(now);
    };
    const paint = (now: number) => {
      if (!bay || !place) return;
      const still = calm.matches;
      const dt = still || !last ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      if (still) {
        time = STILL;
        rings.fill(-1);
        [aim[0], aim[1]] = sweep(time);
        LIGHTS[light].forEach((v, i) => (colour[i] = v));
      } else {
        time += dt;
        if (until && time > until) {
          target = null;
          until = 0;
        }
        const goal = target ?? sweep(time);
        const turn = 1 - Math.exp(-dt * (target ? 4 : 1.4));
        aim[0] += (goal[0] - aim[0]) * turn;
        aim[1] += (goal[1] - aim[1]) * turn;
        const fade = 1 - Math.exp(-dt * 2.2);
        LIGHTS[light].forEach((v, i) => (colour[i] += (v - colour[i]) * fade));
        for (let i = 2; i < rings.length; i += 3) {
          if (rings[i] >= 0) rings[i] = rings[i] > 6 ? -1 : rings[i] + dt;
        }
      }
      bay.draw({ time, glow: colour, light: colour.slice(3), aim, rings }, place, !still);
      if (!still) wake();
    };
    const wake = () => {
      if (!frame && visible && bay && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const refresh = () => {
      last = 0;
      wake();
    };

    const load = async () => {
      if (bay || loading) return;
      loading = true;
      try {
        const { createBay } = await import("./bay-scene");
        if (gone) return;
        bay = createBay(canvas);
        if (bay) {
          measure();
          paint(performance.now()); // never fade in an empty canvas
          canvas.dataset.ready = "";
        }
      } catch (error) {
        console.warn(error); // the drawing stays
      } finally {
        loading = false;
      }
    };

    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      void load();
    }, { rootMargin: "600px" });
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    const resize = new ResizeObserver(() => {
      if (!bay) return;
      bay.resize();
      measure();
      // Resizing clears the canvas; draw before the browser paints it.
      cancelAnimationFrame(frame);
      frame = 0;
      paint(performance.now());
    });
    near.observe(foot);
    seen.observe(foot);
    resize.observe(canvas);

    const at = (event: MouseEvent): [number, number] | null => {
      if (!place) return null;
      const box = canvas.getBoundingClientRect();
      return [
        WIDTH / 2 + (event.clientX - box.left - place.middle) / place.scale,
        (place.horizon - (event.clientY - box.top)) / place.scale,
      ];
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return; // a finger is scrolling
      target = at(event);
      until = 0;
    };
    const leave = (event: PointerEvent) => {
      if (event.pointerType !== "touch") target = null;
    };
    const click = (event: MouseEvent) => {
      const point = at(event);
      if (!bay || !point || (event.target as Element).closest("a, button, dialog")) return;
      if (window.getSelection()?.isCollapsed === false) return; // they were selecting text
      light = (light + 1) % LIGHTS.length;
      if (calm.matches) return wake();
      target = point;
      until = time + HOLD;
      if (point[1] < -2) {
        rings.set([point[0], point[1], 0], next * 3);
        next = (next + 1) % 4;
      }
    };
    const lost = (event: Event) => {
      event.preventDefault();
      bay = null;
      delete canvas.dataset.ready;
    };
    const restored = () => void load();

    foot.addEventListener("pointermove", move, { passive: true });
    foot.addEventListener("pointerleave", leave);
    foot.addEventListener("click", click);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    document.addEventListener("visibilitychange", refresh);
    calm.addEventListener("change", refresh);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      near.disconnect();
      seen.disconnect();
      resize.disconnect();
      foot.removeEventListener("pointermove", move);
      foot.removeEventListener("pointerleave", leave);
      foot.removeEventListener("click", click);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      document.removeEventListener("visibilitychange", refresh);
      calm.removeEventListener("change", refresh);
      delete canvas.dataset.ready;
      bay?.dispose();
    };
  }, []);

  return <canvas className="foot-night" ref={ref} aria-hidden="true" />;
}
