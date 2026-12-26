"use client";

// Runs the rock (strata-scene.ts) behind the journey section, exactly under the
// layers' boxes, also while one opens. Its lamp follows the mouse, goes where
// someone taps, and otherwise wanders by itself; it comes in from the surface.
// Loaded only when the section is near, drawn only while it is on screen, and a
// still picture under reduced motion.

import { useEffect, useRef } from "react";
import type { createStrata } from "./strata-scene";
import { BEDS, FOSSILS, type Rock } from "./strata-shape";

const HOLD = 5; // seconds the lamp stays where someone tapped
const STILL = 3; // the moment shown when nothing may move
const STEP = 256; // px: the canvas grows in steps, not with every frame of an opening
const AROUND = 200; // px drawn above and below the screen

export default function StrataStage() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const section = canvas.closest("section")!;
    const box = canvas.parentElement!;
    const layers = [...section.querySelectorAll<HTMLElement>("[data-rock]")].slice(0, BEDS);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const rock: Rock = {
      count: layers.length,
      tops: new Float32Array(BEDS),
      beds: new Float32Array(BEDS * 4),
      fossils: new Float32Array(FOSSILS * 4),
    };
    layers.forEach((el, i) => {
      const rgb = parseInt(el.dataset.rock!.slice(1), 16);
      rock.beds.set([(rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, el.dataset.open ? 1 : 0], i * 4);
    });

    let scene: ReturnType<typeof createStrata> = null;
    let loading = false, gone = false, visible = false;
    let frame = 0, last = 0, time = 0, until = 0, measured = 0;
    let width = 0, height = 0;
    let target: [number, number] | null = null;
    let lamp: [number, number] | null = null;

    /** The lamp's own path, around the upper layers. */
    const wander = (): [number, number] => [
      width * (0.62 + 0.24 * Math.sin(time * 0.23)),
      rock.tops[0] + Math.min(height - rock.tops[0], 640) * (0.5 + 0.36 * Math.sin(time * 0.31 - 0.6)),
    ];

    const measure = () => {
      const all = box.getBoundingClientRect();
      const tall = Math.ceil(all.height / STEP) * STEP;
      if (all.width !== width || tall !== height) {
        [width, height] = [all.width, tall];
        canvas.style.height = `${tall}px`;
        scene?.resize();
      }
      let fossil = 0;
      rock.fossils.fill(0);
      layers.forEach((el, i) => {
        rock.tops[i] = el.getBoundingClientRect().top - all.top;
        if (!("fossil" in el.dataset) || fossil === FOSSILS) return;
        // In the middle of the free part of the row, if there is one.
        const row = el.querySelector(".st-row")!.getBoundingClientRect();
        const role = el.querySelector(".st-role")!.getBoundingClientRect();
        const when = el.querySelector(".st-when")!.getBoundingClientRect();
        const [from, to] = role.left < when.left ? [role.right, when.left] : [when.right, role.left];
        const radius = Math.min(42, row.height * 0.38);
        if (Math.abs(role.top - when.top) > 40 || to - from < radius * 2 + 48) return;
        rock.fossils.set([(from + to) / 2 - all.left, row.top - all.top + row.height / 2, radius, 0.6 + fossil * 2.1], fossil * 4);
        fossil++;
      });
    };

    const paint = (now: number) => {
      if (!scene) return;
      const still = calm.matches;
      const dt = still || !last ? 0 : Math.max(0, Math.min(0.1, (now - last) / 1000));
      last = now;
      time = still ? STILL : time + dt;
      if (until && time > until) {
        target = null;
        until = 0;
      }
      const goal = (!still && target) || wander();
      lamp ??= still ? goal : [width * 0.25, rock.tops[0] - 40];
      const turn = still ? 1 : 1 - Math.exp(-dt * (target ? 6 : 1.3));
      lamp[0] += (goal[0] - lamp[0]) * turn;
      lamp[1] += (goal[1] - lamp[1]) * turn;
      const cut = still ? 1 : 1 - Math.exp(-dt * 7);
      layers.forEach((el, i) => {
        const at = i * 4 + 3;
        rock.beds[at] += ((el.dataset.open ? 1 : 0) - rock.beds[at]) * cut;
      });
      const { top } = canvas.getBoundingClientRect();
      const all = still || now - measured < 40; // what is off the screen moved too
      scene.draw(rock, { time, lamp }, all ? 0 : -top - AROUND, all ? height : window.innerHeight - top + AROUND, !still);
      if (!still) wake();
    };
    const tick = (now: number) => {
      frame = 0;
      if (!visible || document.hidden) return;
      // While a layer opens, the observer below paints each frame at its new size.
      if (now - measured < 40 && !calm.matches) return wake();
      paint(now);
    };
    const wake = () => {
      if (!frame && visible && scene && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const refresh = () => {
      last = 0;
      wake();
    };

    const load = async () => {
      if (scene || loading) return;
      loading = true;
      try {
        const { createStrata } = await import("./strata-scene");
        if (gone) return;
        measure();
        scene = createStrata(canvas);
        if (scene) {
          paint(performance.now()); // never show an empty canvas
          canvas.dataset.ready = "";
        }
      } catch (error) {
        console.warn(error); // the plain layers stay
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
      if (!scene) return;
      measure();
      // Before the browser shows the new layout, so the rock never lags behind the text.
      measured = performance.now();
      paint(measured);
    });
    near.observe(section);
    seen.observe(section);
    resize.observe(box);
    layers.forEach((el) => resize.observe(el));

    const at = (event: MouseEvent): [number, number] => {
      const { left, top } = canvas.getBoundingClientRect();
      return [event.clientX - left, event.clientY - top];
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return; // a finger is scrolling
      target = at(event);
      until = 0;
    };
    const leave = (event: PointerEvent) => {
      if (event.pointerType !== "touch") target = null;
    };
    const click = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return; // the mouse already leads it
      target = at(event);
      until = time + HOLD;
    };
    const lost = (event: Event) => {
      event.preventDefault();
      scene = null;
      delete canvas.dataset.ready;
    };
    const restored = () => void load();

    section.addEventListener("pointermove", move, { passive: true });
    section.addEventListener("pointerleave", leave);
    section.addEventListener("click", click as EventListener);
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
      section.removeEventListener("pointermove", move);
      section.removeEventListener("pointerleave", leave);
      section.removeEventListener("click", click as EventListener);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      document.removeEventListener("visibilitychange", refresh);
      calm.removeEventListener("change", refresh);
      delete canvas.dataset.ready;
      scene?.dispose();
    };
  }, []);

  return (
    <div className="st-rock" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}
