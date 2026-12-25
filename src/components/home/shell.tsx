"use client";

// The interactive frame around the home page and the section pages: navbar,
// reveals, visit tracking and the chat. The pages are server-rendered children.
// It stays mounted from page to page, so effects that read the page run again
// when the address changes.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import LanguageSelect from "@/components/language-select";
import { useHeroLean } from "@/components/hero-lean";
import { SoundButton } from "@/components/sound";
import { dirOf, pathFor, type Lang } from "@/lib/i18n";
import { initTracking, trackSection } from "@/lib/track";
import type { Ui } from "@/lib/translations";
import { ChatContext, useCompanion } from "./chat";

const sectionIds = ["work", "skills", "journey", "about", "contact"];
// In the order of `nav`. Work is part of the home page; the rest have their own.
const links = ["work", "skills", "journey", "about"];

const onScroll = (notify: () => void) => {
  window.addEventListener("scroll", notify, { passive: true });
  return () => window.removeEventListener("scroll", notify);
};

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
  const pathname = usePathname();
  const path = pathname.replace(/^\/(fr|ar)(?=\/|$)/, "") || "/";
  const onHome = path === "/";
  useHeroLean(root, pathname);
  const [menu, setMenu] = useState(false);
  const [armed, setArmed] = useState(false);
  const [activeSection, setActiveSection] = useState("top");
  const { panel, busy, open: chatOpen, openChat, ask } = useCompanion({ lang, ui, privacy });
  const scrolled = useSyncExternalStore(onScroll, () => window.scrollY > 24, () => false);
  // The home page has its hero to get past; the other pages start on their section.
  const past = onHome ? activeSection !== "top" : scrolled;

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
  }, [pathname]);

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
  }, [pathname]);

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
  }, [pathname]);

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
        <Link
          href={onHome ? "#top" : pathFor(lang)}
          className="mark"
          dir="ltr"
          onClick={() => setMenu(false)}
          aria-label={home}
        >
          Ouss<span>.</span>
        </Link>
        <nav id="navigation" data-open={menu}>
          {links.map((id, i) => {
            const work = id === "work";
            const href = !work ? pathFor(lang, `/${id}`) : onHome ? "#work" : `${pathFor(lang)}#work`;
            const current = work
              ? onHome && activeSection === "work" && "location"
              : path === `/${id}` && "page";
            return (
              <Link href={href} key={id} aria-current={current || undefined} onClick={() => setMenu(false)}>
                {nav[i]}
              </Link>
            );
          })}
        </nav>
        <div className="tools">
          <SoundButton onLabel={ui.soundOn} offLabel={ui.soundOff} title={ui.sound} />
          <LanguageSelect lang={lang} label={ui.language} path={path} />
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
      {(!onHome || activeSection !== "top") && !chatOpen && (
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
