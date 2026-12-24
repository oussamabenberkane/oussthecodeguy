"use client";

// The canvas behind a projects page. The renderer is loaded once the page is idle,
// and without WebGL there is simply no one there.

import { useEffect, useRef } from "react";
import type { Warrior as Scene } from "./warrior-scene";
import type { HallStyle } from "./styles";

export function Warrior({ style }: { style: HallStyle }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const current = useRef(style);

  useEffect(() => {
    current.current = style;
    scene.current?.style(style);
  }, [style]);

  useEffect(() => {
    const canvas = ref.current;
    const hall = canvas?.parentElement;
    if (!canvas || !hall) return;
    let gone = false;
    const load = () =>
      void import("./warrior-scene").then(({ createWarrior }) => {
        if (!gone) scene.current = createWarrior(canvas, hall, current.current);
      });
    // Safari has no requestIdleCallback.
    const idle = typeof window.requestIdleCallback === "function";
    const waiting = idle ? window.requestIdleCallback(load, { timeout: 1500 }) : window.setTimeout(load, 300);
    return () => {
      gone = true;
      if (idle) window.cancelIdleCallback(waiting);
      else window.clearTimeout(waiting);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  return <canvas ref={ref} className="wk-warrior" aria-hidden="true" />;
}
