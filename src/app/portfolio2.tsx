"use client";

import Image from "next/image";
import Link from "next/link";
import { Geist } from "next/font/google";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  education,
  experience,
  profile,
  projects,
  stack,
} from "@/lib/portfolio";
import { projectSlug } from "@/lib/case-studies";
import { getTrackIds, initTracking, trackSection } from "@/lib/track";
import "./portfolio2.css";

const body = Geist({ subsets: ["latin"], variable: "--p2-sans" });

type Lang = "en" | "fr" | "ar";
type Theme = "dark" | "light";
type Message = { role: "user" | "assistant"; content: string };
const translations = {
  en: {
    nav: ["Work", "Systems", "Journey", "About", "Contact"],
    eyebrow: "Software engineer & product builder",
    seeWork: "Explore my work",
    talk: "Let's talk",

    projectsTitle: "More projects",
    viewCase: "Read the case study",
    visit: "Visit live product",
    systemsLabel: "02 / HOW I THINK",
    systemsTitle: "How I build software.",
    systemsText: "Choose a layer to see what I work on and which tools I use.",
    systemNames: [
      "Experience",
      "Application",
      "Intelligence",
      "Data",
      "Infrastructure",
    ],
    systemInfo: [
      "Accessible interfaces that adapt to screen size and reading direction.",
      "APIs, contracts, validation, and workflows.",
      "Model integration grounded in real product tasks.",
      "Durable data models and deliberate access patterns.",
      "Reliable delivery, observability, and cloud operations.",
    ],
    journeyLabel: "03 / EXPERIENCE",
    journeyTitle: "Experience and education.",
    education: "Education",
    aboutLabel: "04 / PERSON BEHIND THE CODE",
    aboutTitle: "More than the stack.",
    aboutText:
      "I’m based in Béjaïa, Algeria. Off the clock, I play basketball and guitar. Coaching and teaching have taught me how to explain a difficult idea and when to step back and listen.",
    contactLabel: "05 / START SOMETHING",
    contactTitle: "Let’s work together.",
    contactText:
      "Hiring an engineer or looking for help with a product? Tell me about your team and what you’re building.",
    email: "Start a conversation",
    resume: "Download résumé",
    links: "Find me elsewhere",
    assistant: "Ask Ouss",
    assistantDesc:
      "A grounded AI guide to my public work and experience. It will say when it doesn't know.",
    assistantPlaceholder: "Ask about my work or experience…",
    send: "Send",
    close: "Close",
    loading: "Thinking…",
    errors: "Couldn't get an answer. Please try again.",
    theme: "Toggle color theme",
    sound: "Toggle ambient sound",
    language: "Select language",
    skipContent: "Skip to content",
  },
  fr: {
    nav: ["Projets", "Systèmes", "Parcours", "À propos", "Contact"],
    eyebrow: "Ingénieur logiciel & créateur de produits",
    seeWork: "Explorer mes projets",
    talk: "Discutons",

    projectsTitle: "Autres projets",
    viewCase: "Lire l'étude de cas",
    visit: "Voir le produit",
    systemsLabel: "02 / MA MÉTHODE",
    systemsTitle: "Penser en systèmes.",
    systemsText:
      "Une carte simplifiée des couches techniques sur lesquelles je travaille. Sélectionnez une couche pour en savoir plus.",
    systemNames: [
      "Expérience",
      "Application",
      "Intelligence",
      "Données",
      "Infrastructure",
    ],
    systemInfo: [
      "Des interfaces conçues pour les personnes.",
      "API, contrats, validation et processus.",
      "Des modèles d'IA au service de tâches concrètes.",
      "Modèles de données fiables et accès maîtrisé.",
      "Déploiements fiables, observabilité et cloud.",
    ],
    journeyLabel: "03 / EXPÉRIENCE",
    journeyTitle: "Le parcours derrière le produit.",
    education: "Formation",
    aboutLabel: "04 / AU-DELÀ DU CODE",
    aboutTitle: "Plus qu'une stack.",
    aboutText:
      "J'aime concevoir des systèmes, mais surtout comprendre ceux qui les utilisent. Le basketball, le coaching, l'enseignement et la musique nourrissent mon approche.",
    contactLabel: "05 / IMAGINONS LA SUITE",
    contactTitle: "Un défi ambitieux à relever ?",
    contactText:
      "Disponible pour échanger autour d'ingénierie, de produits numériques et de collaborations internationales.",
    email: "Entrer en contact",
    resume: "Télécharger mon CV",
    links: "Mes réseaux",
    assistant: "Demander à Ouss",
    assistantDesc:
      "Un assistant IA fondé sur mon parcours public. S'il ne sait pas, il le dira.",
    assistantPlaceholder: "Un projet, une compétence…",
    send: "Envoyer",
    close: "Fermer",
    loading: "Réflexion…",
    errors: "Impossible de répondre. Veuillez réessayer.",
    theme: "Changer le thème",
    sound: "Activer ou couper l'ambiance sonore",
    language: "Choisir la langue",
    skipContent: "Aller au contenu",
  },
  ar: {
    nav: ["الأعمال", "الأنظمة", "المسيرة", "عني", "التواصل"],
    eyebrow: "مهندس برمجيات / صانع منتجات / ذكاء اصطناعي",
    seeWork: "استكشف أعمالي",
    talk: "لنتحدث",

    projectsTitle: "مشاريع أخرى",
    viewCase: "اقرأ دراسة المشروع",
    visit: "زيارة المنتج",
    systemsLabel: "02 / كيف أفكر",
    systemsTitle: "التفكير كنظام.",
    systemsText:
      "خريطة مبسطة للطبقات التقنية التي أعمل عليها. اختر طبقة لمعرفة المزيد.",
    systemNames: ["التجربة", "التطبيق", "الذكاء", "البيانات", "البنية التحتية"],
    systemInfo: [
      "واجهات مصممة للناس.",
      "واجهات برمجة وعقود وتحقق وسير عمل.",
      "دمج الذكاء الاصطناعي في مهام فعلية.",
      "نماذج بيانات متينة وتحكم في الوصول.",
      "نشر موثوق ومراقبة وخدمات سحابية.",
    ],
    journeyLabel: "03 / الخبرة",
    journeyTitle: "الرحلة وراء العمل.",
    education: "التعليم",
    aboutLabel: "04 / الإنسان وراء الكود",
    aboutTitle: "أكثر من تقنيات.",
    aboutText:
      "أهتم بالأنظمة وبالأشخاص الذين يستخدمونها. كرة السلة والتدريب والتعليم والموسيقى تمنحني نظرة تعاونية ومتوازنة.",
    contactLabel: "05 / لنبدأ",
    contactTitle: "هل لديك فكرة طموحة؟",
    contactText: "يسعدني التعاون في تحديات هندسية ومنتجات رقمية وفرص دولية.",
    email: "ابدأ المحادثة",
    resume: "تحميل السيرة الذاتية",
    links: "حساباتي",
    assistant: "اسأل عن أسامة",
    assistantDesc:
      "مساعد ذكاء اصطناعي يستند إلى المعلومات المهنية العامة فقط، ويعترف بما لا يعرفه.",
    assistantPlaceholder: "اسأل عن مشروع أو مهارة أو خبرة…",
    send: "إرسال",
    close: "إغلاق",
    loading: "يفكر…",
    errors: "تعذّر الحصول على إجابة. حاول مجددًا.",
    theme: "تغيير المظهر",
    sound: "تشغيل أو إيقاف الصوت",
    language: "اختيار اللغة",
    skipContent: "انتقل إلى المحتوى",
  },
};

const projectSummaries: Record<Lang, Record<string, string>> = {
  en: {
    Wedey:
      "AI-assisted recruitment, connecting candidate workflows, company teams, and product intelligence.",
    "Voteer Platform":
      "A distributed voting platform powered by a Spring Boot backend for multiple frontend experiences.",
    Orkestra:
      "An operational cockpit unifying broker workflows and business systems.",
    Sila: "A map-driven discovery experience for property projects, apartments, and land.",
    EimaraCo:
      "Digital services and communication for shared residential communities.",
  },
  fr: {
    Wedey:
      "Le recrutement assisté par l'IA, au service des candidats et des équipes.",
    "Voteer Platform":
      "Une plateforme de vote distribuée, basée sur Spring Boot et plusieurs interfaces.",
    Orkestra:
      "Un cockpit métier réunissant les outils et processus des courtiers.",
    Sila: "La découverte de projets immobiliers et terrains grâce à une interface cartographique.",
    EimaraCo:
      "Des services numériques pour les résidences et la communication entre copropriétaires.",
  },
  ar: {
    Wedey: "توظيف مدعوم بالذكاء الاصطناعي يربط المرشحين وفرق العمل.",
    "Voteer Platform":
      "منصة تصويت موزعة تعتمد على Spring Boot وتخدم واجهات متعددة.",
    Orkestra: "لوحة موحدة لعمليات الوسطاء وأنظمة الأعمال.",
    Sila: "استكشاف المشاريع والعقارات والأراضي عبر الخرائط.",
    EimaraCo: "خدمات رقمية وتواصل لإدارة المجمعات السكنية.",
  },
};

const featured = projects.filter((p) => ["Sila", "EimaraCo"].includes(p.title));
const others = projects.filter((p) => !featured.includes(p));
const anchors = ["work", "systems", "journey", "about", "contact"];

function SoundToggle({ label }: { label: string }) {
  const [on, setOn] = useState(false);
  const graph = useRef<{
    ctx: AudioContext;
    oscillators: OscillatorNode[];
  } | null>(null);
  useEffect(
    () => () => {
      graph.current?.oscillators.forEach((x) => x.stop());
      void graph.current?.ctx.close();
    },
    [],
  );
  const toggle = async () => {
    if (on) {
      graph.current?.oscillators.forEach((x) => x.stop());
      await graph.current?.ctx.close();
      graph.current = null;
      setOn(false);
      return;
    }
    try {
      const ctx = new AudioContext();
      const oscillators = [110, 164.81, 220].map((frequency, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = frequency;
        gain.gain.value = index === 0 ? 0.012 : 0.005;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        return osc;
      });
      graph.current = { ctx, oscillators };
      setOn(true);
    } catch {
      setOn(false);
    }
  };
  return (
    <button
      type="button"
      className="p2-tool"
      onClick={() => void toggle()}
      aria-label={label}
      aria-pressed={on}
      title={label}
    >
      {on ? "♫ On" : "♫ Off"}
    </button>
  );
}

function useCompanion({ lang, close }: { lang: Lang; close: () => void }) {
  const t = translations[lang];
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroll.current?.scrollTo({
      top: scroll.current.scrollHeight,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [messages, busy]);
  const sendMessage = async (value: string) => {
    if (!value.trim() || busy) return;
    const message = value.trim();
    const next = [...messages, { role: "user", content: message } as Message];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-8), ...getTrackIds() }),
      });
      if (!response.ok) throw new Error("Chat unavailable");
      const result = (await response.json()) as { reply?: string };
      if (!result.reply) throw new Error("Empty reply");
      setMessages([...next, { role: "assistant", content: result.reply }]);
    } catch {
      setError(t.errors);
    } finally {
      setBusy(false);
    }
  };
  const suggestions =
    lang === "fr"
      ? [
          "Quels projets as-tu réalisés ?",
          "Quelle est ton expérience AWS ?",
          "Parle-moi de ton travail en IA.",
        ]
      : lang === "ar"
        ? [
            "ما المشاريع التي أنجزتها؟",
            "ما خبرتك في الحوسبة السحابية؟",
            "حدثني عن عملك في الذكاء الاصطناعي.",
          ]
        : [
            "What products have you built?",
            "What is your cloud experience?",
            "Tell me about your AI work.",
          ];
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [close]);
  const panel = (
    <aside
      className="p2-chat"
      role="dialog"
      aria-modal="false"
      aria-label={t.assistant}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      <div className="p2-chat-head">
        <span>
          <span className="p2-online" /> {t.assistant}
        </span>
        <button type="button" onClick={close} aria-label={t.close}>
          ✕
        </button>
      </div>
      <div className="p2-chat-body" ref={scroll} aria-live="polite">
        <p className="p2-chat-note">{t.assistantDesc}</p>
        {!messages.length && (
          <div className="p2-chat-suggestions">
            {suggestions.map((question) => (
              <button
                key={question}
                type="button"
                disabled={busy}
                onClick={() => void sendMessage(question)}
              >
                {question} ↗
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <p key={i} className={`p2-bubble p2-bubble-${m.role}`}>
            {m.content}
          </p>
        ))}
        {busy && (
          <p className="p2-chat-note p2-thinking">
            <span aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {t.loading}
          </p>
        )}
        {error && (
          <p role="alert" className="p2-chat-error">
            {error}
          </p>
        )}
      </div>
      <form
        className="p2-chat-form"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void sendMessage(input);
        }}
      >
        <input
          autoFocus
          aria-label={t.assistantPlaceholder}
          placeholder={t.assistantPlaceholder}
          maxLength={500}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          aria-label={t.send}
        >
          ↗
        </button>
      </form>
    </aside>
  );
  return { panel, sendMessage, busy };
}

export default function Page({ initialLang = "en" }: { initialLang?: Lang }) {
  const lang = initialLang;
  const [theme, setTheme] = useState<Theme>("dark");
  const [hydrated, setHydrated] = useState(false);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState("");
  const [chat, setChat] = useState(false);
  const close = useCallback(() => setChat(false), []);
  const [layer, setLayer] = useState(1);
  const [activeSection, setActiveSection] = useState("top");
  useEffect(() => {
    const sections = ["top", ...anchors]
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
  const { panel, sendMessage, busy } = useCompanion({ lang, close });
  const t = translations[lang];
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const savedTheme = localStorage.getItem("p2-theme");
      setTheme(
        savedTheme === "light" || savedTheme === "dark"
          ? savedTheme
          : window.matchMedia("(prefers-color-scheme: light)").matches
            ? "light"
            : "dark",
      );
      setHydrated(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    localStorage.setItem("p2-language", lang);
    return () => {
      document.documentElement.dir = "ltr";
      document.documentElement.lang = "en";
    };
  }, [lang, hydrated]);
  useEffect(() => {
    if (hydrated) localStorage.setItem("p2-theme", theme);
  }, [theme, hydrated]);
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
  const home = lang === "fr" ? "Accueil" : lang === "ar" ? "الرئيسية" : "Home";
  const subtitle = {
    en: "I build software for real estate, recruitment and online voting, from the first screen to the cloud infrastructure.",
    fr: "Je développe des plateformes pour l’immobilier, le recrutement et le vote en ligne, de l’interface au cloud.",
    ar: "أطوّر منصات للعقارات والتوظيف والتصويت الإلكتروني، من واجهة المستخدم إلى البنية السحابية.",
  }[lang];
  return (
    <div
      className={body.variable + " p2"}
      data-theme={theme}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      <a className="p2-skip" href="#main">
        {t.skipContent}
      </a>
      <header className="p2-mast" data-solid={activeSection !== "top" || menu}>
        <a
          href="#top"
          className="mark"
          dir="ltr"
          onClick={() => setMenu(false)}
          aria-label={home}
        >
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
              {t.nav[i]}
            </a>
          ))}
        </nav>
        <div className="tools">
          <button
            onClick={() => setTheme((x) => (x === "dark" ? "light" : "dark"))}
            aria-label={t.theme}
            title={t.theme}
          >
            {theme === "dark" ? "☼" : "◐"}
          </button>
          <select
            aria-label={t.language}
            value={lang}
            onChange={(e) =>
              window.location.assign(
                (e.target.value === "en" ? "/" : "/" + e.target.value) +
                  window.location.hash,
              )
            }
          >
            <option value="en">EN</option>
            <option value="fr">FR</option>
            <option value="ar">AR</option>
          </select>
          <a className="action" href="#contact" onClick={() => setMenu(false)}>
            {t.talk} ↗
          </a>
          <button
            className="menu"
            aria-label={menu ? t.close : "Menu"}
            aria-controls="navigation"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {menu ? "×" : "☰"}
          </button>
        </div>
      </header>
      <main id="main">
        <section id="top" className="hero">
          <Image
            className="portrait"
            src="/ouss-office.png"
            fill
            sizes="100vw"
            preload
            alt="Oussama Benberkane"
          />
          <div className="lead">
            <p className="caption">{t.eyebrow}</p>
            <h1>
              {lang === "ar" ? (
                <>
                  أسامة
                  <br />
                  بن بركان
                </>
              ) : (
                <>
                  Oussama
                  <br />
                  Benberkane
                </>
              )}
            </h1>
            <p className="summary">{subtitle}</p>
            <form
              className="p2-ask"
              onSubmit={(event) => {
                event.preventDefault();
                setChat(true);
                if (query.trim() && !busy) {
                  void sendMessage(query);
                  setQuery("");
                }
              }}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <path d="M10 4Q10 13 1 13Q10 13 10 22Q10 13 19 13Q10 13 10 4ZM19 1v8M15 5h8" />
              </svg>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={500}
                aria-label={t.assistantPlaceholder}
                placeholder={t.assistantPlaceholder}
              />
              <button className="action">
                {t.assistant} <span>→</span>
              </button>
            </form>
            <div className="quick">
              <a href="#work">{t.seeWork} ↓</a>
              <a href={`/cv${lang}-software.pdf`} download>
                {t.resume} ↗
              </a>
            </div>
          </div>
        </section>
        <section id="work" aria-label={t.nav[0]}>
          <div className="pair">
            {featured.map((p) => (
              <Link key={p.title} href={"/projects/" + projectSlug(p.title)}>
                <Image
                  src={
                    p.title === "Sila"
                      ? "/projects/sila-cover.webp"
                      : "/projects/eimara-cover.jpg"
                  }
                  fill
                  alt=""
                  sizes="(max-width:760px) 100vw, 50vw"
                />
                <div>
                  <p className="caption">
                    {t.nav[0]} / {p.year}
                  </p>
                  <h2>{p.title}</h2>
                  <p>{projectSummaries[lang][p.title]}</p>
                  <span>{t.viewCase} ↗</span>
                </div>
              </Link>
            ))}
          </div>
          <div className="gallery p2-section">
            <h2>{t.projectsTitle}</h2>
            <div className="projects">
              {others.map((p) => (
                <article key={p.title}>
                  <Link href={"/projects/" + projectSlug(p.title)}>
                    <div className="preview">
                      <Image
                        src={p.poster!}
                        fill
                        alt=""
                        sizes="(max-width:600px) 95vw, (max-width:950px) 45vw, 29vw"
                      />
                    </div>
                    <h3>
                      {p.title} <span>↗</span>
                    </h3>
                  </Link>
                  <p>
                    {p.year} · {p.stack.slice(0, 3).join(" / ")}
                  </p>
                  {p.href && (
                    <a href={p.href} target="_blank" rel="noreferrer">
                      {t.visit} ↗
                    </a>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="p2-systems p2-section" id="systems">
          <p className="caption">{t.systemsLabel}</p>
          <div className="p2-systems-head">
            <h2>{t.systemsTitle}</h2>
            <p>{t.systemsText}</p>
          </div>
          <div className="p2-systems-grid">
            <div
              className="p2-layer-list"
              role="group"
              aria-label={t.systemsTitle}
            >
              {t.systemNames.map((name, i) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={layer === i}
                  className={layer === i ? "active" : ""}
                  onClick={() => setLayer(i)}
                >
                  <span>0{i + 1}</span>
                  <strong>{name}</strong>
                  <span>↗</span>
                </button>
              ))}
            </div>
            <div className="p2-layer-detail" aria-live="polite">
              <h3>{t.systemNames[layer]}</h3>
              <p>{t.systemInfo[layer]}</p>
              <div className="p2-layer-tags">
                {(layer === 0
                  ? ["React", "Next.js", "UX"]
                  : layer === 1
                    ? ["Spring Boot", "TypeScript", "REST"]
                    : layer === 2
                      ? ["LLMs", "Python", "AI"]
                      : layer === 3
                        ? ["PostgreSQL", "Redis", "Supabase"]
                        : ["AWS", "Docker", "CI/CD"]
                ).map((x) => (
                  <span key={x}>{x}</span>
                ))}
              </div>
            </div>
          </div>
        </section>
        <section className="p2-journey p2-section" id="journey">
          <p className="caption">{t.journeyLabel}</p>
          <h2>{t.journeyTitle}</h2>
          <ol className="p2-timeline">
            {experience.map((job, i) => (
              <li key={job.company + job.start}>
                <span className="p2-time-index">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3>{job.company}</h3>
                  <p>{job.role}</p>
                  <details className="p2-job-details">
                    <summary>
                      {lang === "fr"
                        ? "Voir les missions"
                        : lang === "ar"
                          ? "عرض المهام"
                          : "Explore role"}
                    </summary>
                    <p>{job.summary}</p>
                    <div className="p2-layer-tags">
                      {job.stack.map((tech) => (
                        <span key={tech}>{tech}</span>
                      ))}
                    </div>
                  </details>
                </div>
                <span className="p2-job-period">
                  {job.start} — {job.end}
                </span>
              </li>
            ))}
          </ol>
          <h3 className="p2-edu-heading">{t.education}</h3>
          <div className="p2-education">
            {education.map((e) => (
              <div key={e.degree}>
                <span>
                  {e.start} — {e.end}
                </span>
                <strong>{e.degree}</strong>
                <span>{e.institution}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="p2-about p2-section" id="about">
          <p className="caption">{t.aboutLabel}</p>
          <div className="p2-about-grid">
            <div>
              <h2>{t.aboutTitle}</h2>
              <p>{t.aboutText}</p>
            </div>
            <Image
              src="/ouss-basketball.png"
              alt="Oussama"
              width={1536}
              height={1024}
              sizes="(max-width:800px) 100vw, 45vw"
            />
          </div>
          <div className="p2-stack">
            {stack.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
        </section>
        <section className="p2-contact p2-section" id="contact">
          <p className="caption">{t.contactLabel}</p>
          <h2>{t.contactTitle}</h2>
          <p>{t.contactText}</p>
          <a className="p2-contact-mail" href={`mailto:${profile.email}`}>
            {t.email}
            <span>↗</span>
          </a>
          <div className="p2-contact-links">
            <a href="/cven-software.pdf" download>
              {t.resume} / EN ↓
            </a>
            <a href="/cvfr-software.pdf" download>
              {t.resume} / FR ↓
            </a>
            <a href="/cvar-software.pdf" download>
              {t.resume} / AR ↓
            </a>
            {profile.social
              .filter((s) => !s.href.startsWith("mailto:"))
              .map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {s.label} ↗
                </a>
              ))}
          </div>
        </section>
      </main>
      <footer className="p2-footer">
        <span>© 2026 Oussama Benberkane</span>
        <SoundToggle label={t.sound} />
        <a href="#top">{home} ↑</a>
      </footer>
      {activeSection !== "top" && !chat && (
        <button className="p2-ai-launch" onClick={() => setChat(true)}>
          ✦ {t.assistant}
        </button>
      )}
      {chat && panel}
    </div>
  );
}
