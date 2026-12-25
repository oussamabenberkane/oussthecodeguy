"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createGuitar } from "./guitar";
import {
  BEJAIA, EYE, LAMP_Y, LAMP_Z, LASTS, LEDGE, RESTED, THINGS, WIDE, lampFor, stage, thingAt, type Stage, type Thing, type Vec2,
} from "./lamplight-plan";
import type { Lamplight as Scene } from "./lamplight-scene";
import { useSound } from "./sound";
import "./lamplight.css";

export type LamplightCopy = {
  label: string;
  /** What the picture shows, for someone who can't see it. */
  picture: string;
  things: Record<Thing, { name: string; title: string; text: string }>;
};

const NARROW = "(max-width: 759px)";
/** Seconds the lamp takes to look along the ledge the first time it is seen. */
const TOUR = 4.2;
/** How fast the lamp catches up, per second: with a pointer, and on its way back (there within a second). */
const FOLLOW = 18, RETURN = 6;
const MUSIC = THINGS.indexOf("music");
/** Raise the number when scripts/about/still.mjs draws new ones. */
const still = (size: string, rtl: boolean) => `/about/ledge-${size}${rtl ? "-rtl" : ""}-1.webp`;

const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * Things on a ledge and one lamp. The lamp follows the pointer and every shadow
 * moves with it; left alone it goes back to where the stones' shadows meet as
 * Mount Gouraya. A thing that is pressed gets the lamp, moves and says a line.
 */
export default function Lamplight({ copy, rtl, children }: { copy: LamplightCopy; rtl: boolean; children: ReactNode }) {
  const wall = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState(BEJAIA);
  const [ready, setReady] = useState(false);
  const { playing } = useSound();
  const audible = useRef(playing);
  const press = useRef<(thing: number) => void>(() => {});
  useEffect(() => { audible.current = playing; }, [playing]);

  useEffect(() => {
    const box = wall.current!, surface = canvas.current!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)"), narrow = window.matchMedia(NARROW);
    let scene: Scene | null = null, on: Stage | null = null;
    let loading = false, gone = false, visible = false, centred = false;
    let frame = 0, last = 0, tour = -1, toured = false;
    let shown = BEJAIA;
    let follow: Vec2 | null = null;
    let lamp: Vec2 | null = null;
    let touch: { id: number; x: number; dragging: boolean } | null = null;
    let dragged = false, letGo = 0;
    const ages = new Float32Array(THINGS.length).fill(RESTED);
    let guitar: ReturnType<typeof createGuitar> | null = null;
    let strums: number[] = [];

    /** Where the lamp should be now. */
    const goal = (room: Stage): Vec2 => {
      if (follow) return follow;
      const home = lampFor(room, shown);
      if (tour >= 0) {
        // Out to one side, across to the other and home, lowest where it passes the ends.
        const s = ease(Math.min(1, tour / TOUR)), swing = Math.sin(s * Math.PI * 2);
        const reach = room.half - 0.35 + room.way * Math.sign(swing) * home[0];
        return [home[0] - room.way * swing * reach, home[1] - 0.04 * Math.abs(swing)];
      }
      // Pressing the stones swings the lamp away first, so the mountain breaks and mends.
      if (shown === BEJAIA && ages[BEJAIA] < LASTS[BEJAIA]) return [home[0] + room.way * 1.1 * room.size, home[1]];
      return home;
    };

    const paint = (now: number) => {
      if (!scene || !on) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (calm.matches) {
        tour = -1;
        follow = null;
        ages.fill(RESTED);
        lamp = lampFor(on, shown);
        scene.draw(lamp, ages);
        last = 0;
        return;
      }
      if (tour >= 0) tour = tour + dt > TOUR ? -1 : tour + dt;
      let moving = tour >= 0;
      for (let i = 0; i < ages.length; i++) {
        if (ages[i] >= LASTS[i]) ages[i] = RESTED;
        else {
          ages[i] += dt;
          moving = true;
        }
      }
      const to = goal(on);
      lamp ??= [...to];
      const pull = 1 - Math.exp(-dt * (follow || tour >= 0 ? FOLLOW : RETURN));
      lamp[0] += (to[0] - lamp[0]) * pull;
      lamp[1] += (to[1] - lamp[1]) * pull;
      if (Math.abs(to[0] - lamp[0]) + Math.abs(to[1] - lamp[1]) > 0.0006) moving = true;
      else lamp = [...to];
      scene.watch();
      scene.draw(lamp, ages);
      if (moving) wake();
      else last = 0; // nothing moves, so nothing is drawn until someone touches it
    };
    const tick = (now: number) => {
      frame = 0;
      if (visible && !document.hidden) paint(now);
      else last = 0;
    };
    const wake = () => { if (!frame && scene && visible && !document.hidden) frame = requestAnimationFrame(tick); };
    const refresh = () => { last = 0; wake(); };

    // The tour starts once the ledge itself is on screen and drawn, and only ever once.
    const begin = () => {
      if (centred && scene && !toured) {
        toured = true;
        if (!follow && !calm.matches) tour = 0;
      }
      refresh();
    };

    const measure = () => {
      if (!scene) return;
      const rect = surface.getBoundingClientRect();
      const { unit } = stage(rect.width, rtl, narrow.matches);
      on = scene.resize(rect.height - LEDGE.overhang * unit, rtl, narrow.matches);
      if (!follow) lamp = null;
    };
    const load = async () => {
      if (scene || loading) return;
      loading = true;
      try {
        const { createLamplight } = await import("./lamplight-scene");
        if (gone) return;
        scene = createLamplight(surface);
        if (scene) {
          measure();
          paint(performance.now()); // never fade in an empty canvas
          setReady(true);
          begin();
        }
      } catch (error) {
        scene = null;
        console.warn(error); // the still picture stays
      } finally {
        loading = false;
      }
    };

    press.current = (thing) => {
      shown = thing;
      tour = -1;
      toured = true;
      if (!scene) return;
      if (!calm.matches) ages[thing] = 0;
      strums.forEach(clearTimeout);
      strums = [];
      // The strings only sound for someone who has turned the site's sound on.
      if (thing === MUSIC && audible.current) {
        const strings = (guitar ??= createGuitar());
        strums = [0, 1, 2, 3, 4, 5].map((i) => window.setTimeout(() => strings.pluck(i), i * 50));
      }
      wake();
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
    const watched = new IntersectionObserver(([entry]) => {
      centred = entry.isIntersecting;
      begin();
    }, { threshold: 0.55 });
    const resize = new ResizeObserver(() => {
      if (!scene) return;
      measure();
      // Resizing clears the canvas; draw before the browser paints it.
      cancelAnimationFrame(frame);
      frame = 0;
      paint(performance.now());
    });

    /** A pointer's place on the wall, in units. */
    const at = (event: MouseEvent): Vec2 | null => {
      if (!on) return null;
      const rect = surface.getBoundingClientRect();
      return [(event.clientX - rect.left) / on.unit - on.half, (rect.bottom - event.clientY) / on.unit - LEDGE.overhang];
    };
    const lead = (event: MouseEvent) => {
      const point = at(event);
      if (!point || !on || calm.matches) return;
      // The bulb stands nearer the eye than the wall, so it needs less to look as far across.
      const limit = on.half - 0.1, home = on.spots[BEJAIA].x;
      const x = Math.max(-limit, Math.min(limit, point[0] * (1 - LAMP_Z / EYE[2])));
      const y = 0.1 + 0.36 * Math.max(0, Math.min(1, point[1] / 2.4));
      // Close to the one place that matters, the lamp finds it by itself.
      const hold = 1 - ease(Math.max(0, Math.min(1, (Math.abs(x - home) - 0.05) / 0.17)));
      follow = [x + (home - x) * hold, y + (LAMP_Y - y) * hold];
      tour = -1;
      toured = true;
      window.clearTimeout(letGo);
      wake();
    };
    const release = () => {
      follow = null;
      wake();
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "touch") {
        // Scrolling under a resting mouse also counts as a move, and would cut the tour short.
        if (!event.movementX && !event.movementY) return;
        const point = at(event);
        box.style.cursor = point && on && thingAt(on, ...point) >= 0 ? "pointer" : "";
        return lead(event);
      }
      if (touch?.id !== event.pointerId) return;
      // A finger moves the lamp once it goes sideways; going up or down scrolls the page.
      if (!touch.dragging && Math.abs(event.clientX - touch.x) > 5) touch.dragging = dragged = true;
      if (touch.dragging) lead(event);
    };
    const down = (event: PointerEvent) => {
      dragged = false;
      if (event.pointerType === "touch" && event.isPrimary) touch = { id: event.pointerId, x: event.clientX, dragging: false };
    };
    const up = (event: PointerEvent) => {
      if (touch?.id !== event.pointerId) return;
      if (touch.dragging) release();
      touch = null;
    };
    const leave = (event: PointerEvent) => { if (event.pointerType !== "touch") release(); };
    const click = (event: MouseEvent) => {
      if (dragged || window.getSelection()?.isCollapsed === false) return;
      const point = at(event), thing = point && on ? thingAt(on, ...point) : -1;
      if (thing >= 0) {
        setOpen(thing);
        press.current(thing);
      } else if ((event as PointerEvent).pointerType === "touch") {
        // A tap on the wall calls the lamp over for a moment.
        lead(event);
        letGo = window.setTimeout(release, 900);
      }
    };
    const lost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      frame = 0;
      scene = null;
      setReady(false);
    };
    const restored = () => void load();

    near.observe(box);
    seen.observe(box);
    watched.observe(box);
    resize.observe(surface);
    box.addEventListener("pointermove", move, { passive: true });
    box.addEventListener("pointerdown", down, { passive: true });
    box.addEventListener("pointerup", up);
    box.addEventListener("pointercancel", up);
    box.addEventListener("pointerleave", leave);
    box.addEventListener("click", click);
    surface.addEventListener("webglcontextlost", lost);
    surface.addEventListener("webglcontextrestored", restored);
    document.addEventListener("visibilitychange", refresh);
    calm.addEventListener("change", refresh);
    return () => {
      gone = true;
      press.current = () => {};
      cancelAnimationFrame(frame);
      window.clearTimeout(letGo);
      strums.forEach(clearTimeout);
      guitar?.close();
      for (const observer of [near, seen, watched, resize]) observer.disconnect();
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerdown", down);
      box.removeEventListener("pointerup", up);
      box.removeEventListener("pointercancel", up);
      box.removeEventListener("pointerleave", leave);
      box.removeEventListener("click", click);
      surface.removeEventListener("webglcontextlost", lost);
      surface.removeEventListener("webglcontextrestored", restored);
      document.removeEventListener("visibilitychange", refresh);
      calm.removeEventListener("change", refresh);
      scene?.dispose();
    };
  }, [rtl]);

  const said = copy.things[THINGS[open]];
  return (
    <div className="lamp" data-ready={ready}>
      <div className="lamp-wall" ref={wall}>
        <picture>
          <source media={NARROW} srcSet={still("narrow", rtl)} />
          <img className="lamp-still" src={still("wide", rtl)} alt={copy.picture} loading="lazy" decoding="async" />
        </picture>
        <canvas className="lamp-canvas" ref={canvas} aria-hidden="true" />
        <div className="lamp-head">{children}</div>
      </div>
      <div className="lamp-things" role="group" aria-label={copy.label}>
        {THINGS.map((thing, i) => (
          <button
            key={thing}
            type="button"
            aria-pressed={i === open}
            style={{ "--at": WIDE.at[i] } as CSSProperties}
            onClick={() => { setOpen(i); press.current(i); }}
          >
            {copy.things[thing].name}
          </button>
        ))}
      </div>
      <p className="lamp-said" role="status">
        <strong>{said.title}</strong> {said.text}
      </p>
    </div>
  );
}
