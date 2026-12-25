"use client";

// The splash panel: the live court, today's caption on it, and the lettering that
// lands with a move. The renderer loads once the page is idle; until then, and
// without WebGL 2, the panel is a painted sunset (fitness.css).

import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import type { Beat, Move, Stance } from "./player";
import type { Splash as Scene } from "./scene";

const LETTERS: Record<Beat, string> = { slam: "BOOM!", swish: "SWISH!", peak: "UP!", pump: "YES!" };

export function Splash({ stance, ref, children }: { stance: Stance; ref: Ref<{ play: (move: Move) => void }>; children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const wanted = useRef(stance);
  const [word, setWord] = useState<{ text: string; n: number } | null>(null);

  useImperativeHandle(ref, () => ({ play: (move) => scene.current?.play(move) }), []);
  useEffect(() => {
    wanted.current = stance;
    scene.current?.stance(stance);
  }, [stance]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let gone = false, hide = 0;
    const heard = (beat: Beat) => {
      setWord((w) => ({ text: LETTERS[beat], n: (w?.n ?? 0) + 1 }));
      window.clearTimeout(hide);
      hide = window.setTimeout(() => setWord(null), 1100);
    };
    const load = async () => {
      const font = getComputedStyle(el).getPropertyValue("--fit-display");
      // The shirt is printed with this font, so it has to be there first.
      const [{ createSplash }] = await Promise.all([import("./scene"), document.fonts.load(`40px ${font}`).catch(() => null)]);
      if (gone) return;
      scene.current = createSplash(el, wanted.current, heard);
      if (scene.current) el.dataset.on = "";
    };
    // Safari has no requestIdleCallback.
    const idle = typeof window.requestIdleCallback === "function";
    const waiting = idle ? window.requestIdleCallback(load, { timeout: 1200 }) : window.setTimeout(load, 200);
    return () => {
      gone = true;
      if (idle) window.cancelIdleCallback(waiting);
      else window.clearTimeout(waiting);
      window.clearTimeout(hide);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  return (
    <section className="fit-splash" aria-label="Today at a glance">
      <canvas ref={canvas} aria-hidden="true" />
      <button type="button" className="fit-court" aria-label="Take a shot" title="Take a shot" onClick={() => scene.current?.play("shot")} />
      {word && (
        <span key={word.n} className="fit-word" aria-hidden="true">
          {word.text}
        </span>
      )}
      {children}
    </section>
  );
}
