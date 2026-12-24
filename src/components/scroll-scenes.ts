"use client";

import { type RefObject, useEffect } from "react";

const clamp = (n: number) => Math.max(0, Math.min(1, n));

type Item = {
  el: HTMLElement;
  top: number;
  height: number;
  scene: boolean;
  pinned: boolean;
  written: Record<string, string>;
};

/**
 * Native scrolling: cache geometry on resize, then write custom properties the
 * CSS turns into transforms. Every value follows the scroll position alone.
 *
 * [data-scene]  --in   0 to 1 while its top crosses the screen, bottom to top
 *               --out  0 to 1 while it leaves, or while the next scene covers it
 *               --progress  0 to 1 over the whole pinned stretch
 * [data-lag], [data-drift]  --travel  -1 to 1 from first to last visible pixel
 *
 * A scene whose CSS sets --pinned: 1 stays put while the next one slides over it.
 * Half covered, it gets [data-covered] and a "cover" event, so its video can rest.
 */
export function useScrollScenes(root: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const page = root.current;
    if (!page) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)");
    const targets = Array.from(page.querySelectorAll<HTMLElement>("[data-scene], [data-lag], [data-drift]"));
    const hero = page.querySelector<HTMLElement>('[data-scene="hero"]');
    let items: Item[] = [];
    let frame = 0;
    let viewport = window.innerHeight;
    let end = 0;

    const write = (item: Item, key: string, value: number) => {
      const next = value.toFixed(4);
      if (item.written[key] === next) return;
      item.written[key] = next;
      item.el.style.setProperty(key, next);
    };
    const cover = (el: HTMLElement, covered: boolean) => {
      if (el.hasAttribute("data-covered") === covered) return;
      el.toggleAttribute("data-covered", covered);
      el.dispatchEvent(new Event("cover"));
    };
    const draw = () => {
      frame = 0;
      if (reduce.matches) return;
      const y = window.scrollY;
      for (const item of items) {
        const { top, height } = item;
        const offset = y - top;
        if (!item.scene) {
          write(item, "--travel", 2 * clamp((offset + viewport) / (height + viewport)) - 1);
          continue;
        }
        // The last scene may never reach the top of the screen: finish at the page's end.
        const reach = Math.max(1, Math.min(viewport, end - top + viewport));
        write(item, "--in", top < viewport ? 1 : clamp((offset + viewport) / reach));
        const out = item.pinned
          ? clamp((offset - height + 2 * viewport) / viewport)
          : clamp(offset / height);
        write(item, "--out", out);
        cover(item.el, item.pinned && out > 0.5);
        write(item, "--progress", clamp(offset / Math.max(1, height - viewport)));
      }
    };
    const queue = () => {
      if (!frame && !reduce.matches) frame = requestAnimationFrame(draw);
    };
    const measure = () => {
      viewport = window.innerHeight;
      end = document.documentElement.scrollHeight - viewport;
      // Offset geometry is unaffected by animated transforms.
      items = targets.map((el) => {
        let top = 0;
        let node: HTMLElement | null = el;
        while (node) {
          top += node.offsetTop;
          node = node.offsetParent as HTMLElement | null;
        }
        const scene = "scene" in el.dataset;
        const pinned = scene && getComputedStyle(el).getPropertyValue("--pinned").trim() === "1";
        return { el, top, height: el.offsetHeight, scene, pinned, written: {} };
      });
      if (reduce.matches) {
        for (const { el } of items) {
          for (const key of ["--in", "--out", "--progress", "--travel"]) el.style.removeProperty(key);
          cover(el, false);
        }
        still();
      } else queue();
    };

    // The mouse leans the hero's layers apart. Eased, and at rest once it arrives.
    const aim = [0, 0], lean = [0, 0];
    let leaning = 0;
    let before = 0;
    const settle = (now: number) => {
      leaning = 0;
      // The PIN dialog lines up with the face, so nothing may move under it.
      if (!hero || page.querySelector("dialog[open]")) return;
      const ease = 1 - Math.exp(-Math.min(50, now - before) / 140);
      before = now;
      let moving = false;
      [0, 1].forEach((i) => {
        lean[i] += (aim[i] - lean[i]) * ease;
        if (Math.abs(aim[i] - lean[i]) < 0.002) lean[i] = aim[i];
        else moving = true;
        hero.style.setProperty(i ? "--my" : "--mx", lean[i].toFixed(4));
      });
      if (moving) leaning = requestAnimationFrame(settle);
    };
    const leanTo = (x: number, y: number) => {
      aim[0] = x;
      aim[1] = y;
      if (leaning) return;
      before = performance.now();
      leaning = requestAnimationFrame(settle);
    };
    const point = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !mouse.matches || reduce.matches || !hero) return;
      if (window.scrollY > hero.offsetHeight) return;
      leanTo((2 * event.clientX) / window.innerWidth - 1, (2 * event.clientY) / viewport - 1);
    };
    const leave = () => {
      if (!reduce.matches) leanTo(0, 0);
    };
    const still = () => {
      cancelAnimationFrame(leaning);
      leaning = 0;
      aim.fill(0);
      lean.fill(0);
      hero?.style.removeProperty("--mx");
      hero?.style.removeProperty("--my");
    };

    // A pinned scene can hold the focus while another one covers it: bring it back.
    const focus = (event: FocusEvent) => {
      const el = event.target as HTMLElement;
      const item = items.find((entry) => entry.pinned && entry.el.contains(el));
      if (!item || !el.matches(":focus-visible") || el.closest("dialog")) return;
      const hold = item.top + item.height - 2 * viewport;
      if (window.scrollY > hold + viewport * 0.1) window.scrollTo({ top: item.top, behavior: "instant" });
    };

    const resize = new ResizeObserver(measure);
    resize.observe(page);
    measure();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", measure);
    window.addEventListener("pointermove", point, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    page.addEventListener("focusin", focus);
    reduce.addEventListener("change", measure);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(leaning);
      resize.disconnect();
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", measure);
      window.removeEventListener("pointermove", point);
      document.documentElement.removeEventListener("pointerleave", leave);
      page.removeEventListener("focusin", focus);
      reduce.removeEventListener("change", measure);
    };
  }, [root]);
}
