"use client";

import { useCallback, useEffect, useRef } from "react";
import { createGuitar } from "./guitar";
import Lamplight from "./lamplight";
import ReelStage, { type ReelCopy } from "./reel-stage";
import { useSound } from "./sound";

type Props = { copy: ReelCopy; caption: string; title: string; text: string; rtl: boolean };

/** The person behind the work: a lamp-lit ledge with their things, then music, basketball, gaming, coding and books. */
export default function PassionsStage({ copy, caption, title, text, rtl }: Props) {
  const guitar = useRef<ReturnType<typeof createGuitar> | null>(null);
  const { playing } = useSound();
  const audible = useRef(playing);
  useEffect(() => { audible.current = playing; }, [playing]);
  useEffect(() => () => { guitar.current?.close(); guitar.current = null; }, []);

  const load = useCallback(async (canvas: HTMLCanvasElement) => {
    const { createScene } = await import("./passions-scene");
    return createScene(canvas, {
      // The strings only sound for someone who has turned the site's sound on.
      pluck: (string) => { if (audible.current) (guitar.current ??= createGuitar()).pluck(string); },
    });
  }, []);

  return (
    <ReelStage
      copy={copy}
      rtl={rtl}
      load={load}
      layer={Lamplight}
      opening={
        <>
          <p className="caption">{caption}</p>
          <h1>{title}</h1>
          <p>{text}</p>
        </>
      }
    />
  );
}
