"use client";

import { type RefObject, useEffect } from "react";

/**
 * The mouse leans the hero's layers apart: --mx and --my go from -1 to 1 across
 * the screen, and portfolio2.css moves each layer by them. Eased, and at rest
 * once it arrives. Nothing here follows the scroll.
 */
export function useHeroLean(root: RefObject<HTMLDivElement | null>, page: string) {
  useEffect(() => {
    const hero = root.current?.querySelector<HTMLElement>(".hero");
    if (!hero) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const aim = [0, 0], lean = [0, 0];
    let frame = 0;
    let before = 0;

    const settle = (now: number) => {
      frame = 0;
      // The PIN dialog lines up with the face, so nothing may move under it.
      if (hero.querySelector("dialog[open]")) return;
      const ease = 1 - Math.exp(-Math.min(50, now - before) / 140);
      before = now;
      let moving = false;
      [0, 1].forEach((i) => {
        lean[i] += (aim[i] - lean[i]) * ease;
        if (Math.abs(aim[i] - lean[i]) < 0.002) lean[i] = aim[i];
        else moving = true;
        hero.style.setProperty(i ? "--my" : "--mx", lean[i].toFixed(4));
      });
      if (moving) frame = requestAnimationFrame(settle);
    };
    const leanTo = (x: number, y: number) => {
      aim[0] = x;
      aim[1] = y;
      if (frame) return;
      before = performance.now();
      frame = requestAnimationFrame(settle);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || reduce.matches || window.scrollY > hero.offsetHeight) return;
      leanTo((2 * event.clientX) / window.innerWidth - 1, (2 * event.clientY) / window.innerHeight - 1);
    };
    const leave = () => {
      if (!reduce.matches) leanTo(0, 0);
    };
    const still = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      aim.fill(0);
      lean.fill(0);
      hero.style.removeProperty("--mx");
      hero.style.removeProperty("--my");
    };

    const page = document.documentElement;
    window.addEventListener("pointermove", move, { passive: true });
    page.addEventListener("pointerleave", leave);
    reduce.addEventListener("change", still);
    return () => {
      still();
      window.removeEventListener("pointermove", move);
      page.removeEventListener("pointerleave", leave);
      reduce.removeEventListener("change", still);
    };
  }, [root, page]); // the hero is a new element after coming back to the home page
}
