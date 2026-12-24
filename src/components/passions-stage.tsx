"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef } from "react";
import { createGuitar } from "./guitar";
import ReelStage, { type ReelCopy } from "./reel-stage";
import { useSound } from "./sound";

type Props = { copy: ReelCopy; caption: string; title: string; text: string; rtl: boolean };

/** The person behind the work: a photo that comes apart into music, basketball, gaming, coding and books. */
export default function PassionsStage({ copy, caption, title, text, rtl }: Props) {
  const picture = useRef<HTMLImageElement>(null);
  const guitar = useRef<ReturnType<typeof createGuitar> | null>(null);
  const { playing } = useSound();
  const audible = useRef(playing);
  useEffect(() => { audible.current = playing; }, [playing]);
  useEffect(() => () => { guitar.current?.close(); guitar.current = null; }, []);

  const load = useCallback(async (canvas: HTMLCanvasElement) => {
    const { createScene } = await import("./passions-scene");
    return createScene(canvas, {
      picture: picture.current,
      // The strings only sound for someone who has turned the site's sound on.
      pluck: (string) => { if (audible.current) (guitar.current ??= createGuitar()).pluck(string); },
    });
  }, []);

  return (
    <ReelStage
      copy={copy}
      rtl={rtl}
      load={load}
      opening={
        <>
          <p className="caption">{caption}</p>
          <h2>{title}</h2>
          <p>{text}</p>
        </>
      }
    >
      <Image
        ref={picture}
        className="svc-photo"
        src="/ouss-basketball.png"
        alt="Oussama"
        width={1536}
        height={1024}
        sizes="(max-width:759px) 90vw, 45vw"
      />
    </ReelStage>
  );
}
