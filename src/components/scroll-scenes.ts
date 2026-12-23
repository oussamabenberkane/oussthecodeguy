"use client";

import { type RefObject, useEffect } from "react";

/** Native scrolling: cache geometry on resize, then write compositor properties only. */
export function useScrollScenes(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const page = root.current;
    if (!page) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const targets = Array.from(page.querySelectorAll<HTMLElement>("[data-scene], [data-depth], [data-drift]"));
    let geometry: { el: HTMLElement; top: number; height: number; travel?: string; progress?: string }[] = [];
    let frame = 0;
    let viewport = window.innerHeight;
    const clamp = (n: number) => Math.max(0, Math.min(1, n));
    const draw = () => {
      frame = 0;
      if (reduce.matches) return;
      const y = window.scrollY;
      for (const item of geometry) {
        const { el, top, height } = item;
        // Include endpoints so jumping via an anchor leaves no stale transforms.
        // Track media from first to last visible pixel, including sticky travel.
        const offset = y - top;
        const travel = el.dataset.scene === "hero"
          ? clamp(offset / height)
          : 2 * clamp((offset + viewport) / (height + viewport)) - 1;
        const nextTravel = travel.toFixed(4);
        if (item.travel !== nextTravel) {
          el.style.setProperty("--travel", nextTravel);
          item.travel = nextTravel;
        }
        if (el.dataset.scene) {
          const progress = clamp(offset / Math.max(1, height - viewport));
          const nextProgress = progress.toFixed(4);
          if (item.progress !== nextProgress) {
            el.style.setProperty("--progress", nextProgress);
            item.progress = nextProgress;
          }
        }
      }
    };
    const queue = () => {
      if (!frame && !reduce.matches) frame = requestAnimationFrame(draw);
    };
    const measure = () => {
      page.setAttribute("data-scenes-ready", String(!reduce.matches));
      viewport = window.innerHeight;
      // offset geometry is unaffected by animated transforms.
      geometry = targets.map((el) => {
        let top = 0;
        let node: HTMLElement | null = el;
        while (node) {
          top += node.offsetTop;
          node = node.offsetParent as HTMLElement | null;
        }
        return { el, top, height: el.offsetHeight };
      });
      if (reduce.matches) {
        geometry.forEach((item) => {
          const { el } = item;
          item.travel = undefined;
          item.progress = undefined;
          ["--progress", "--travel"].forEach((key) => el.style.removeProperty(key));
        });
      } else queue();
    };
    const resize = new ResizeObserver(measure);
    resize.observe(page);
    measure();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", measure);
    reduce.addEventListener("change", measure);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", measure);
      reduce.removeEventListener("change", measure);
      page.removeAttribute("data-scenes-ready");
    };
  }, [root]);
}
