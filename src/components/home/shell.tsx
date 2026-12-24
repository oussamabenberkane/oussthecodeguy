"use client";

// The interactive frame around the home page: navbar, scroll effects, visit
// tracking and the chat. The sections themselves are server-rendered children.

import { type ReactNode, useEffect, useRef, useState } from "react";
import LanguageSelect from "@/components/language-select";
import { useScrollScenes } from "@/components/scroll-scenes";
import { SoundButton } from "@/components/sound";
import { dirOf, type Lang } from "@/lib/i18n";
import { initTracking, trackSection } from "@/lib/track";
import type { Ui } from "@/lib/translations";
import { ChatContext, useCompanion } from "./chat";

const anchors = ["work", "skills", "journey", "about", "contact"];

export default function HomeShell({
  lang,
  ui,
  nav,
  home,
  privacy,
  children,
}: {
  lang: Lang;
  ui: Ui;
  nav: string[];
  home: string;
  privacy: string;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  useScrollScenes(root);
  const [menu, setMenu] = useState(false);
  const [armed, setArmed] = useState(false);
  const [activeSection, setActiveSection] = useState("top");
  const { panel, busy, open: chatOpen, openChat, ask } = useCompanion({ lang, ui, privacy });

  useEffect(() => {
    const sections = ["top", ...anchors]
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el);
    // Pinned scenes overlap, so the topmost section is the last one in view.
    const seen = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) seen.add(entry.target);
          else seen.delete(entry.target);
        const top = sections.findLast((el) => seen.has(el));
        if (top) setActiveSection(top.id);
      },
      { rootMargin: "-20% 0px -55% 0px" },
    );
    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Scroll-reveal for anything marked data-reveal (below the fold only).
  useEffect(() => {
    const frame = requestAnimationFrame(() => setArmed(true));
    const els = document.querySelectorAll<HTMLElement>("[data-reveal]");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).dataset.in = "true";
            observer.unobserve(entry.target);
          }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    els.forEach((el) => observer.observe(el));
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    initTracking("portfolio2");
    const ids = anchors
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) trackSection(`page/${entry.target.id}`);
        });
      },
      { rootMargin: "-40% 0px -50% 0px" },
    );
    ids.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!menu) return;
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [menu]);

  return (
    <div ref={root} className={"p2" + (armed ? " armed" : "")} dir={dirOf(lang)}>
      <a className="p2-skip" href="#main">
        {ui.skipContent}
      </a>
      <header
        className="p2-mast"
        data-compact={activeSection !== "top" && !menu}
        data-solid={activeSection !== "top" || menu}
      >
        <a href="#top" className="mark" dir="ltr" onClick={() => setMenu(false)} aria-label={home}>
          Ouss<span>.</span>
        </a>
        <nav id="navigation" data-open={menu}>
          {anchors.slice(0, -1).map((id, i) => (
            <a
              href={"#" + id}
              key={id}
              aria-current={activeSection === id ? "location" : undefined}
              onClick={() => setMenu(false)}
            >
              {nav[i]}
            </a>
          ))}
        </nav>
        <div className="tools">
          <SoundButton onLabel={ui.soundOn} offLabel={ui.soundOff} title={ui.sound} />
          <LanguageSelect lang={lang} label={ui.language} />
          <a className="action" href="#contact" onClick={() => setMenu(false)}>
            {ui.talk} <span aria-hidden="true">↗</span>
          </a>
          <button
            className="menu"
            aria-label={menu ? ui.close : ui.menu}
            aria-controls="navigation"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? "×" : "☰"}
          </button>
        </div>
      </header>
      <ChatContext.Provider value={{ ask, busy }}>{children}</ChatContext.Provider>
      {activeSection !== "top" && !chatOpen && (
        <button className="p2-ai-launch" onClick={openChat}>
          <span className="p2-spark" aria-hidden="true">
            ✦
          </span>
          {ui.assistant}
        </button>
      )}
      {panel}
    </div>
  );
}
