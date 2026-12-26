"use client";

// The interactive frame around the home page: navbar, reveals, visit tracking
// and the chat. The page itself is server-rendered children.

import { type ReactNode, useEffect, useRef, useState } from "react";
import LanguageSelect from "@/components/language-select";
import { useHeroLean } from "@/components/hero-lean";
import { SoundButton } from "@/components/sound";
import { dirOf, type Lang } from "@/lib/i18n";
import { initTracking, trackSection } from "@/lib/track";
import type { Ui } from "@/lib/translations";
import { ChatContext, useCompanion } from "./chat";

const sectionIds = ["work", "skills", "journey", "about", "contact"];
const links = ["work", "skills", "journey", "about"]; // in the order of `nav`

export default function SiteShell({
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
  useHeroLean(root);
  const [menu, setMenu] = useState(false);
  const [armed, setArmed] = useState(false);
  const [activeSection, setActiveSection] = useState("top");
  const { panel, busy, open: chatOpen, openChat, ask } = useCompanion({ lang, ui, privacy });
  const past = activeSection !== "top"; // the hero is behind

  useEffect(() => {
    const sections = ["top", ...sectionIds]
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) setActiveSection(entry.target.id);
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
    const ids = sectionIds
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
        data-compact={past && !menu}
        data-solid={past || menu}
      >
        <a href="#top" className="mark" dir="ltr" onClick={() => setMenu(false)} aria-label={home}>
          Ouss<span>.</span>
        </a>
        <nav id="navigation" data-open={menu}>
          {links.map((id, i) => (
            <a
              href={`#${id}`}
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
      {past && !chatOpen && (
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
