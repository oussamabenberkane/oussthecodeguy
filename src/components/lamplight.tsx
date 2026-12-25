"use client";

import { useEffect, useRef, useState } from "react";
import { EYE, LAMP_Z, LASTS, LEDGE, RESTED, THINGS, lampFor, lampHome, stage, thingAt, type Stage, type Thing, type Vec2 } from "./lamplight-plan";
import type { Lamplight as Scene } from "./lamplight-scene";
import type { LayerProps } from "./reel-stage";
import "./lamplight.css";

const NARROW = "(max-width: 759px)";
/** Seconds the lamp takes to look along the ledge, well within the time the reel gives a scene. */
const TOUR = 3.2;
/** How fast the lamp catches up, per second: with a pointer, and on its way back (there within a second). */
const FOLLOW = 18, RETURN = 6;
/** The scene of the reel a thing leads to. The others only move. */
const LEADS: Partial<Record<Thing, number>> = { music: 1, basketball: 2, games: 3, code: 4, books: 5 };
/** Raise the number when scripts/about/still.mjs draws new ones. */
const still = (size: string, rtl: boolean) => `/about/ledge-${size}${rtl ? "-rtl" : ""}-2.webp`;

const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * The reel's first scene: things on a ledge and one lamp. The lamp follows the
 * pointer and every shadow moves with it. A press on a thing moves it, and goes
 * to its own scene if it has one.
 */
export default function Lamplight({ scene: step, playing, alt, rtl, stay, go }: LayerProps) {
  const wall = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const on = step === 0;
  // The render loop reads these without starting over every time they change.
  const live = useRef({ on, playing, stay, go, begin: () => {} });

  useEffect(() => {
    const entered = on && !live.current.on;
    Object.assign(live.current, { on, playing, stay, go });
    if (entered) live.current.begin();
  }, [on, playing, stay, go]);

  useEffect(() => {
    const box = wall.current!, surface = canvas.current!, state = live.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)"), narrow = window.matchMedia(NARROW);
    let scene: Scene | null = null, room: Stage | null = null;
    let loading = false, gone = false, visible = false;
    let frame = 0, last = 0, tour = -1, shown = -1;
    let follow: Vec2 | null = null;
    let lamp: Vec2 | null = null;
    let touch: { id: number; x: number; dragging: boolean } | null = null;
    let dragged = false, letGo = 0;
    const ages = new Float32Array(THINGS.length).fill(RESTED);

    /** Where the lamp should be now. */
    const goal = (at: Stage): Vec2 => {
      if (follow) return follow;
      const home = shown < 0 ? lampHome(at) : lampFor(at, shown);
      if (tour >= 0) {
        // Out to one side, across to the other and home, lowest where it passes the ends.
        const s = ease(Math.min(1, tour / TOUR)), swing = Math.sin(s * Math.PI * 2);
        const reach = at.half - 0.35 + at.way * Math.sign(swing) * home[0];
        return [home[0] - at.way * swing * reach, home[1] - 0.04 * Math.abs(swing)];
      }
      return home;
    };

    const paint = (now: number) => {
      if (!scene || !room) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (calm.matches) {
        tour = -1;
        follow = null;
        ages.fill(RESTED);
        lamp = lampHome(room);
        scene.draw(lamp, ages);
        last = 0;
        return;
      }
      if (!state.playing || !state.on) tour = -1;
      if (tour >= 0) tour = tour + dt > TOUR ? -1 : tour + dt;
      let moving = tour >= 0;
      for (let i = 0; i < ages.length; i++) {
        if (ages[i] >= LASTS[i]) ages[i] = RESTED;
        else {
          ages[i] += dt;
          moving = true;
        }
      }
      const to = goal(room);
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

    // The lamp looks along the ledge each time the reel plays this scene.
    const begin = () => {
      shown = -1;
      if (state.on && state.playing && !follow && !calm.matches) tour = 0;
      refresh();
    };
    state.begin = begin;

    const measure = () => {
      if (!scene) return;
      const rect = surface.getBoundingClientRect();
      const tall = box.clientHeight; // the canvas reaches further up, but fades there
      const { unit } = stage(rect.width, rtl, narrow.matches, tall);
      room = scene.resize(rect.height - LEDGE.overhang * unit, rtl, narrow.matches, tall);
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

    const press = (thing: number) => {
      shown = thing;
      tour = -1;
      follow = null;
      if (!calm.matches) ages[thing] = 0;
      const next = LEADS[THINGS[thing]];
      if (next) state.go(next);
      else state.stay();
      wake();
    };

    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      void load();
    }, { rootMargin: "600px" });
    // As the reel does: once enough of it is on screen, its time starts running.
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && tour < 0 && !follow) begin();
      else refresh();
    }, { threshold: 0.2 });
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
      if (!room) return null;
      const rect = surface.getBoundingClientRect();
      return [(event.clientX - rect.left) / room.unit - room.half, (rect.bottom - event.clientY) / room.unit - LEDGE.overhang];
    };
    const lead = (event: MouseEvent) => {
      const point = at(event);
      if (!point || !room || calm.matches) return;
      // The bulb stands nearer the eye than the wall, so it needs less to look as far across.
      const limit = room.half - 0.1;
      const x = Math.max(-limit, Math.min(limit, point[0] * (1 - LAMP_Z / EYE[2])));
      follow = [x, 0.1 + 0.36 * Math.max(0, Math.min(1, point[1] / 2.4))];
      tour = -1;
      state.stay();
      window.clearTimeout(letGo);
      wake();
    };
    const release = () => {
      follow = null;
      shown = -1;
      wake();
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "touch") {
        // Scrolling under a resting mouse also counts as a move, and would cut the tour short.
        if (!event.movementX && !event.movementY) return;
        const point = at(event);
        box.style.cursor = point && room && thingAt(room, ...point) >= 0 ? "pointer" : "";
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
      const point = at(event), thing = point && room ? thingAt(room, ...point) : -1;
      if (thing >= 0) press(thing);
      else if ((event as PointerEvent).pointerType === "touch") {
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
      state.begin = () => {};
      cancelAnimationFrame(frame);
      window.clearTimeout(letGo);
      for (const observer of [near, seen, resize]) observer.disconnect();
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

  return (
    <div className="lamp" ref={wall} data-ready={ready} data-on={on}>
      <picture>
        <source media={NARROW} srcSet={still("narrow", rtl)} />
        <img className="lamp-still" src={still("wide", rtl)} alt={alt} loading="lazy" decoding="async" />
      </picture>
      <canvas className="lamp-canvas" ref={canvas} aria-hidden="true" />
    </div>
  );
}
