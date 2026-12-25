"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import type { Scene } from "./reel-gl";
import "./reel-stage.css";

export type ReelCopy = {
  label: string;
  hint: string;
  pause: string;
  play: string;
  /** What the first scene's own layer shows, for someone who can't see it. */
  picture?: string;
  scenes: { tab: string; title: string; text: string; labels: string[]; action?: string }[];
};

/** Something drawn over the canvas and under the words, such as the ledge. */
export type LayerProps = {
  /** The scene that is on, and whether the reel is playing by itself. */
  scene: number;
  playing: boolean;
  alt: string;
  rtl: boolean;
  /** Gives the scene its full time again, because someone is using it. */
  stay: () => void;
  go: (scene: number) => void;
};

/** Seconds each scene gets, the change into it included. */
const HOLD = 4;
const CHANGE = 1.6;
const TURN = Math.PI * 2;

/**
 * An interactive reel of scenes. It plays like a film until someone takes over
 * (tab, tap or drag), then stays on the scene they picked.
 */
export default function ReelStage({ copy, rtl, load: open, opening, ending, layer: Layer }: {
  copy: ReelCopy;
  rtl: boolean;
  /** Loads the renderer. Must keep its identity between renders. */
  load: (canvas: HTMLCanvasElement) => Promise<Scene | null>;
  /** Replaces the first scene's words. */
  opening?: ReactNode;
  /** Follows the last scene's words. */
  ending?: ReactNode;
  layer?: ComponentType<LayerProps>;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const captions = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  // The render loop reads these without re-rendering React every frame.
  const live = useRef({ active: 0, auto: true, paused: false, clock: 0, wake: () => {}, act: () => {} });

  useEffect(() => {
    Object.assign(live.current, { active, auto, paused });
    live.current.wake();
  }, [active, auto, paused]);

  useEffect(() => {
    const box = stage.current!, surface = canvas.current!, layer = captions.current!;
    const state = live.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scene: Scene | null = null;
    let loading = false, gone = false, visible = false;
    let frame = 0, last = 0, time = 0;
    let from = state.active, to = state.active, mix = 1;
    let yaw = 0, pitch = 0, spin = 0;
    let drag: { id: number; x: number; y: number; moved: number } | null = null;
    const pointer: [number, number, number] = [0, 0, 0];
    let felt = 0;

    const tick = (now: number) => {
      frame = 0;
      if (!visible || document.hidden) return;
      const dt = Math.min(0.1, last ? (now - last) / 1000 : 0);
      last = now;
      const still = calm.matches || state.paused;
      if (!still) time += dt;

      if (state.active !== to && mix >= 1) {
        from = to;
        to = state.active;
        mix = 0;
      }
      // Finish an outdated change quickly, then start the requested one.
      if (mix < 1) mix = calm.matches ? 1 : Math.min(1, mix + (dt / CHANGE) * (state.active === to ? 1 : 3));

      if (state.auto && !still && scene) {
        state.clock += dt;
        if (state.clock >= HOLD) {
          state.clock = 0;
          state.active = (state.active + 1) % copy.scenes.length;
          setActive(state.active);
        }
      }
      box.style.setProperty("--played", state.auto ? (state.clock / HOLD).toFixed(3) : "1");

      if (!drag) {
        yaw += spin * dt;
        // Let go, and the shape is back in place within about a second.
        spin *= Math.exp(-dt * 7);
        const home = calm.matches ? 1 : Math.exp(-dt * 3.5);
        yaw *= home;
        pitch *= home;
      }
      pointer[2] += (felt - pointer[2]) * (1 - Math.exp(-dt * 7));

      if (scene) {
        const labels = scene.draw({ from: mix < 1 ? from : to, to, mix: mix < 1 ? mix : 0, time, dt, still, yaw, pitch, pointer, rtl });
        const shown = mix > 0.5 ? to : from;
        Array.from(layer.children).forEach((group, i) => {
          Array.from(group.children).forEach((node, k) => {
            const el = node as HTMLElement, at = i === shown ? labels[k] : undefined;
            el.style.opacity = at ? at.opacity.toFixed(2) : "0";
            if (at) el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
          });
        });
      }
      const settling = mix < 1 || state.active !== to || drag || Math.abs(yaw) + Math.abs(pitch) > 0.002 || Math.abs(felt - pointer[2]) > 0.01 || scene?.busy?.();
      if (!still || settling) wake();
      else last = 0;
    };
    const wake = () => { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick); };
    state.wake = wake;
    state.act = () => { scene?.act?.(); wake(); };

    const load = async () => {
      if (scene || loading) return;
      loading = true;
      try {
        const made = await open(surface);
        if (gone) made?.dispose();
        else scene = made;
        if (scene) setReady(true);
        wake();
        const idle = () => {
          if (gone || !scene?.prepare()) return;
          if ("requestIdleCallback" in window) requestIdleCallback(idle);
          else setTimeout(idle, 60);
        };
        idle();
      } catch (error) {
        // The words and tabs still work without the picture.
        console.warn(error);
      }
      loading = false;
    };

    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      void load();
    }, { rootMargin: "600px" });
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = 0;
      wake();
    }, { threshold: 0.2 });
    near.observe(box);
    seen.observe(box);
    const resize = new ResizeObserver(() => { scene?.resize(); wake(); });
    resize.observe(surface);

    const move = (event: PointerEvent) => {
      const rect = surface.getBoundingClientRect();
      pointer[0] = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer[1] = 1 - ((event.clientY - rect.top) / rect.height) * 2;
      felt = calm.matches ? 0 : 1;
      if (drag?.id === event.pointerId) {
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        yaw += dx * 0.007;
        pitch = Math.max(-0.7, Math.min(0.7, pitch + dy * 0.004));
        spin = calm.matches ? 0 : Math.max(-4, Math.min(4, dx * 0.25));
        drag.x = event.clientX;
        drag.y = event.clientY;
        drag.moved += Math.abs(dx) + Math.abs(dy);
        if (state.auto && Math.abs(yaw) + Math.abs(pitch) > 0.04) setAuto(false);
      }
      wake();
    };
    const down = (event: PointerEvent) => {
      if (event.button) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: 0 };
      spin = 0;
      surface.setPointerCapture(event.pointerId);
      move(event);
    };
    const up = (event: PointerEvent) => {
      if (drag?.id === event.pointerId) {
        if (event.type === "pointerup" && drag.moved < 8 && scene?.act) {
          scene.act([pointer[0], pointer[1]]);
          setAuto(false);
        }
        // It comes back the short way, however often it was turned around.
        yaw -= TURN * Math.round(yaw / TURN);
        drag = null;
      }
      if (event.pointerType !== "mouse") felt = 0;
      wake();
    };
    const leave = () => { felt = 0; wake(); };
    const lost = (event: Event) => { event.preventDefault(); scene = null; setReady(false); };
    const restored = () => void load();
    const refresh = () => { last = 0; wake(); };

    surface.addEventListener("pointermove", move);
    surface.addEventListener("pointerdown", down);
    surface.addEventListener("pointerup", up);
    surface.addEventListener("pointercancel", up);
    surface.addEventListener("pointerleave", leave);
    surface.addEventListener("webglcontextlost", lost);
    surface.addEventListener("webglcontextrestored", restored);
    document.addEventListener("visibilitychange", refresh);
    calm.addEventListener("change", refresh);
    return () => {
      gone = true;
      state.wake = state.act = () => {};
      cancelAnimationFrame(frame);
      near.disconnect();
      seen.disconnect();
      resize.disconnect();
      surface.removeEventListener("pointermove", move);
      surface.removeEventListener("pointerdown", down);
      surface.removeEventListener("pointerup", up);
      surface.removeEventListener("pointercancel", up);
      surface.removeEventListener("pointerleave", leave);
      surface.removeEventListener("webglcontextlost", lost);
      surface.removeEventListener("webglcontextrestored", restored);
      document.removeEventListener("visibilitychange", refresh);
      calm.removeEventListener("change", refresh);
      scene?.dispose();
    };
  }, [copy, rtl, open]);

  const pick = (index: number) => {
    setAuto(false);
    setActive(index);
  };
  const toggle = () => {
    live.current.clock = 0;
    setPaused(!paused);
    if (paused) setAuto(true);
  };

  const stay = useCallback(() => { live.current.clock = 0; }, []);
  const act = () => {
    setAuto(false);
    live.current.act();
  };

  return (
    <div className="svc" ref={stage} role="group" aria-label={copy.label} data-ready={ready} data-auto={auto}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="svc-labels" ref={captions} aria-hidden="true" dir="ltr">
        {copy.scenes.map((scene) => (
          <div key={scene.tab}>
            {scene.labels.map((label) => <span key={label}><bdi>{label}</bdi></span>)}
          </div>
        ))}
      </div>
      {Layer ? <Layer scene={active} playing={auto && !paused} alt={copy.picture ?? ""} rtl={rtl} stay={stay} go={pick} /> : null}
      <div className="svc-in">
        <div className="svc-copy" aria-live={auto ? "off" : "polite"}>
          {copy.scenes.map((scene, i) => (
            <div key={scene.tab} data-on={i === active} aria-hidden={i !== active}>
              {i === 0 && opening ? opening : (
                <>
                  <h3>{scene.title}</h3>
                  <p>{scene.text}</p>
                </>
              )}
              {scene.action ? <button className="svc-act" type="button" onClick={act}>{scene.action}</button> : null}
              {i === copy.scenes.length - 1 ? ending : null}
            </div>
          ))}
        </div>
        <div className="svc-bar">
          <div className="svc-tabs">
            {copy.scenes.map((scene, i) => (
              <button key={scene.tab} type="button" aria-current={i === active} onClick={() => pick(i)}>
                {scene.tab}
              </button>
            ))}
          </div>
          <p className="svc-hint" aria-hidden="true">{copy.hint}</p>
          <button className="svc-play" type="button" aria-label={paused ? copy.play : copy.pause} onClick={toggle}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d={paused ? "M7 4.5v15l12-7.5z" : "M6 5h4v14H6zM14 5h4v14h-4z"} fill="currentColor" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
