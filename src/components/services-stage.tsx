"use client";

import ReelStage, { type ReelCopy } from "./reel-stage";

const load = async (canvas: HTMLCanvasElement) => (await import("./services-scene")).createScene(canvas);

/** The five services, as an interactive reel. */
export default function ServicesStage({ copy, talk, rtl }: { copy: ReelCopy; talk: string; rtl: boolean }) {
  return <ReelStage copy={copy} rtl={rtl} load={load} ending={<a href="#contact">{talk}</a>} />;
}
