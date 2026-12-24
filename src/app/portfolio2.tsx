"use client";

import Image from "next/image";
import Portrait from "./portrait";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Geist } from "next/font/google";
import {
  memo,
  type CSSProperties,
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  education,
  experience,
  profile,
  projects,
  skillLayers,
} from "@/lib/portfolio";
import { projectSlug } from "@/lib/case-studies";
import { getTrackIds, initTracking, trackSection } from "@/lib/track";
import LoopVideo from "@/components/loop-video";
import ServicesStage from "@/components/services-stage";
import { SoundButton } from "@/components/sound";
import "./portfolio2.css";
import { useScrollScenes } from "@/components/scroll-scenes";

const Markdown = dynamic(() => import("@/components/markdown").then((mod) => mod.Markdown));

const body = Geist({ subsets: ["latin"], variable: "--p2-sans" });

type Lang = "en" | "fr" | "ar";
type Message = { role: "user" | "assistant"; content: string; fresh?: boolean };

const translations = {
  en: {
    nav: ["Work", "Skills", "Journey", "About", "Contact"],
    eyebrow: "Software engineer & product builder",
    seeWork: "Explore my work",
    talk: "Let's talk",
    mainLabel: "Selected work",
    mainTitle: "Two products I'm proudest of.",
    projectsLabel: "More work",
    projectsTitle: "More projects",
    viewCase: "Read the case study",
    visit: "Visit live product",
    skillsLabel: "Skills",
    services: {
      label: "Services, interactive presentation",
      hint: "Drag to look around",
      pause: "Pause animation",
      play: "Play animation",
      scenes: [
        {
          tab: "Overview",
          title: "Software, built end to end.",
          text: "Software engineer and product builder in Béjaïa, working with teams remotely.",
          labels: ["Béjaïa"],
        },
        {
          tab: "Full-stack",
          title: "From interface to database.",
          text: "Full-stack platforms, APIs and data models built around real workflows.",
          labels: ["Next.js", "Spring Boot", "PostgreSQL"],
        },
        {
          tab: "AI",
          title: "AI that works in your product.",
          text: "LLM integrations and automation for practical, everyday tasks.",
          labels: ["Input", "Model", "Output"],
        },
        {
          tab: "Cloud",
          title: "Cloud systems ready to scale.",
          text: "Backend architecture, AWS, Docker and reliable delivery pipelines.",
          labels: ["Gateway", "Services", "Database"],
        },
        {
          tab: "Contact",
          title: "Let’s build something sharp.",
          text: "Available for projects and collaborations.",
          labels: [],
        },
      ],
    },
    skillsTitle: "How I build software.",
    skillsText:
      "Five layers, one engineer. The tool in color is the one I reach for first.",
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
    journeyLabel: "Experience",
    journeyTitle: "Experience and education.",
    exploreRole: "Explore role",
    education: "Education",
    aboutLabel: "About",
    aboutTitle: "More than the stack.",
    aboutText:
      "I’m based in Béjaïa, Algeria. Off the clock, I play basketball and guitar. Coaching and teaching have taught me how to explain a difficult idea and when to step back and listen.",
    contactLabel: "Contact",
    contactTitle: "Let’s work together.",
    contactText:
      "Hiring an engineer or looking for help with a product? Tell me about your team and what you’re building.",
    email: "Start a conversation",
    resume: "Download résumé",
    assistant: "Ask Ouss",
    assistantDesc:
      "An AI guide to my public work and experience. It will say when it doesn't know.",
    assistantStatus: "Answers from my public work",
    assistantPlaceholder: "Ask about my work or experience…",
    send: "Send",
    close: "Close",
    loading: "Thinking",
    errors: "Couldn't get an answer. Please try again.",
    soundOn: "Sound on",
    soundOff: "Sound off",
    sound: "Toggle ambient sound",
    language: "Select language",
    skipContent: "Skip to content",
    metrics: { "concurrent users": "concurrent users" } as Record<string, string>,
  },
  fr: {
    nav: ["Projets", "Compétences", "Parcours", "À propos", "Contact"],
    eyebrow: "Ingénieur logiciel & créateur de produits",
    seeWork: "Explorer mes projets",
    talk: "Discutons",
    mainLabel: "Projets phares",
    mainTitle: "Les deux produits dont je suis le plus fier.",
    projectsLabel: "Plus de projets",
    projectsTitle: "Autres projets",
    viewCase: "Lire l'étude de cas",
    visit: "Voir le produit",
    skillsLabel: "Compétences",
    services: {
      label: "Services, présentation interactive",
      hint: "Glissez pour explorer",
      pause: "Mettre l’animation en pause",
      play: "Lancer l’animation",
      scenes: [
        {
          tab: "Aperçu",
          title: "Des logiciels, de bout en bout.",
          text: "Ingénieur logiciel et créateur de produits à Béjaïa, en télétravail avec des équipes partout.",
          labels: ["Béjaïa"],
        },
        {
          tab: "Full-stack",
          title: "De l’interface à la base de données.",
          text: "Plateformes full-stack, API et modèles de données conçus autour de vrais processus métier.",
          labels: ["Next.js", "Spring Boot", "PostgreSQL"],
        },
        {
          tab: "IA",
          title: "Une IA utile dans votre produit.",
          text: "Intégration de LLM et automatisation de tâches concrètes du quotidien.",
          labels: ["Entrée", "Modèle", "Sortie"],
        },
        {
          tab: "Cloud",
          title: "Des systèmes cloud prêts à grandir.",
          text: "Architecture backend, AWS, Docker et déploiements fiables.",
          labels: ["Passerelle", "Services", "Base de données"],
        },
        {
          tab: "Contact",
          title: "Construisons quelque chose de solide.",
          text: "Disponible pour des projets et des collaborations.",
          labels: [],
        },
      ],
    },
    skillsTitle: "Comment je construis un logiciel.",
    skillsText:
      "Cinq couches, un seul ingénieur. L'outil en couleur est celui que j'utilise en premier.",
    systemNames: [
      "Expérience",
      "Application",
      "Intelligence",
      "Données",
      "Infrastructure",
    ],
    systemInfo: [
      "Des interfaces accessibles, conçues pour les personnes.",
      "API, contrats, validation et processus.",
      "Des modèles d'IA au service de tâches concrètes.",
      "Modèles de données fiables et accès maîtrisé.",
      "Déploiements fiables, observabilité et cloud.",
    ],
    journeyLabel: "Expérience",
    journeyTitle: "Le parcours derrière le produit.",
    exploreRole: "Voir les missions",
    education: "Formation",
    aboutLabel: "À propos",
    aboutTitle: "Plus qu'une stack.",
    aboutText:
      "J'aime concevoir des systèmes, mais surtout comprendre ceux qui les utilisent. Le basketball, le coaching, l'enseignement et la musique nourrissent mon approche.",
    contactLabel: "Contact",
    contactTitle: "Un défi ambitieux à relever ?",
    contactText:
      "Disponible pour échanger autour d'ingénierie, de produits numériques et de collaborations internationales.",
    email: "Entrer en contact",
    resume: "Télécharger mon CV",
    assistant: "Demander à Ouss",
    assistantDesc:
      "Un assistant IA fondé sur mon parcours public. S'il ne sait pas, il le dira.",
    assistantStatus: "Réponses issues de mon travail public",
    assistantPlaceholder: "Un projet, une compétence…",
    send: "Envoyer",
    close: "Fermer",
    loading: "Réflexion",
    errors: "Impossible de répondre. Veuillez réessayer.",
    soundOn: "Son activé",
    soundOff: "Son coupé",
    sound: "Activer ou couper l'ambiance sonore",
    language: "Choisir la langue",
    skipContent: "Aller au contenu",
    metrics: { "concurrent users": "utilisateurs simultanés" } as Record<
      string,
      string
    >,
  },
  ar: {
    nav: ["الأعمال", "المهارات", "المسيرة", "عني", "التواصل"],
    eyebrow: "مهندس برمجيات / صانع منتجات / ذكاء اصطناعي",
    seeWork: "استكشف أعمالي",
    talk: "لنتحدث",
    mainLabel: "أبرز الأعمال",
    mainTitle: "المنتجان اللذان أفخر بهما أكثر.",
    projectsLabel: "مزيد من الأعمال",
    projectsTitle: "مشاريع أخرى",
    viewCase: "اقرأ دراسة المشروع",
    visit: "زيارة المنتج",
    skillsLabel: "المهارات",
    services: {
      label: "الخدمات، عرض تفاعلي",
      hint: "اسحب للاستكشاف",
      pause: "إيقاف الحركة مؤقتًا",
      play: "تشغيل الحركة",
      scenes: [
        {
          tab: "نظرة عامة",
          title: "برمجيات متكاملة من البداية إلى النهاية.",
          text: "مهندس برمجيات وصانع منتجات في بجاية، أعمل عن بُعد مع الفرق.",
          labels: ["بجاية"],
        },
        {
          tab: "التطوير",
          title: "من الواجهة إلى قاعدة البيانات.",
          text: "منصات متكاملة وواجهات برمجية ونماذج بيانات مبنية حول سير عمل فعلي.",
          labels: ["Next.js", "Spring Boot", "PostgreSQL"],
        },
        {
          tab: "الذكاء",
          title: "ذكاء اصطناعي يعمل داخل منتجك.",
          text: "دمج النماذج اللغوية وأتمتة المهام اليومية العملية.",
          labels: ["المدخلات", "النموذج", "المخرجات"],
        },
        {
          tab: "السحابة",
          title: "أنظمة سحابية جاهزة للتوسع.",
          text: "هندسة الخوادم وAWS وDocker ومسارات نشر موثوقة.",
          labels: ["البوابة", "الخدمات", "قاعدة البيانات"],
        },
        {
          tab: "التواصل",
          title: "لنبنِ شيئًا متقنًا.",
          text: "متاح للمشاريع والتعاون.",
          labels: [],
        },
      ],
    },
    skillsTitle: "كيف أبني البرمجيات.",
    skillsText: "خمس طبقات ومهندس واحد. الأداة الملوّنة هي أول ما أستخدمه.",
    systemNames: ["التجربة", "التطبيق", "الذكاء", "البيانات", "البنية التحتية"],
    systemInfo: [
      "واجهات سهلة الاستخدام ومصممة للناس.",
      "واجهات برمجة وعقود وتحقق وسير عمل.",
      "دمج الذكاء الاصطناعي في مهام فعلية.",
      "نماذج بيانات متينة وتحكم في الوصول.",
      "نشر موثوق ومراقبة وخدمات سحابية.",
    ],
    journeyLabel: "الخبرة",
    journeyTitle: "الرحلة وراء العمل.",
    exploreRole: "عرض المهام",
    education: "التعليم",
    aboutLabel: "عني",
    aboutTitle: "أكثر من تقنيات.",
    aboutText:
      "أهتم بالأنظمة وبالأشخاص الذين يستخدمونها. كرة السلة والتدريب والتعليم والموسيقى تمنحني نظرة تعاونية ومتوازنة.",
    contactLabel: "التواصل",
    contactTitle: "هل لديك فكرة طموحة؟",
    contactText: "يسعدني التعاون في تحديات هندسية ومنتجات رقمية وفرص دولية.",
    email: "ابدأ المحادثة",
    resume: "تحميل السيرة الذاتية",
    assistant: "اسأل عن أسامة",
    assistantDesc:
      "مساعد ذكاء اصطناعي يستند إلى المعلومات المهنية العامة فقط، ويعترف بما لا يعرفه.",
    assistantStatus: "إجابات من أعماله المنشورة",
    assistantPlaceholder: "اسأل عن مشروع أو مهارة أو خبرة…",
    send: "إرسال",
    close: "إغلاق",
    loading: "يفكر",
    errors: "تعذّر الحصول على إجابة. حاول مجددًا.",
    soundOn: "الصوت يعمل",
    soundOff: "الصوت متوقف",
    sound: "تشغيل أو إيقاف الصوت",
    language: "اختيار اللغة",
    skipContent: "انتقل إلى المحتوى",
    metrics: { "concurrent users": "مستخدم متزامن" } as Record<string, string>,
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

// Lead with the strongest work; the remaining projects keep their editorial order.
const mainTitles = ["Wedey", "Voteer Platform"];
const main = mainTitles.map((t) => projects.find((p) => p.title === t)!);
const others = projects.filter((p) => !mainTitles.includes(p.title));
const anchors = ["work", "skills", "journey", "about", "contact"];
const idx = (i: number) => ({ "--i": i }) as CSSProperties;

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------------ chat */

function Reply({
  text,
  animate,
  onGrow,
}: {
  text: string;
  animate: boolean;
  onGrow: () => void;
}) {
  const words = text.split(/(\s+)/);
  const [shown, setShown] = useState(animate ? 0 : words.length);
  useEffect(() => {
    if (!animate || reducedMotion()) {
      const frame = requestAnimationFrame(() => setShown(words.length));
      return () => cancelAnimationFrame(frame);
    }
    const timer = window.setInterval(() => {
      setShown((n) => {
        if (n >= words.length) {
          window.clearInterval(timer);
          return n;
        }
        return n + 2;
      });
      onGrow();
    }, 28);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, text]);
  return (
    <Markdown
      text={words.slice(0, shown).join("")}
      partial={shown < words.length}
    />
  );
}

function useCompanion({ lang }: { lang: Lang }) {
  const t = translations[lang];
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scroll = useRef<HTMLDivElement>(null);
  const closing = useRef<number>(0);

  const toBottom = useCallback(() => {
    const el = scroll.current;
    if (el) el.scrollTo({ top: el.scrollHeight });
  }, []);
  useEffect(() => {
    scroll.current?.scrollTo({
      top: scroll.current.scrollHeight,
      behavior: reducedMotion() ? "instant" : "smooth",
    });
  }, [messages, busy, mounted]);

  const openChat = useCallback(() => {
    void import("@/components/markdown");
    window.clearTimeout(closing.current);
    setMounted(true);
    setOpen(true);
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    closing.current = window.setTimeout(() => setMounted(false), 260);
  }, []);
  useEffect(() => {
    if (!open) return;
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [open, close]);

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
        body: JSON.stringify({
          messages: next.slice(-8).map(({ role, content }) => ({ role, content })),
          ...getTrackIds(),
        }),
      });
      if (!response.ok) throw new Error("Chat unavailable");
      const result = (await response.json()) as { reply?: string };
      if (!result.reply) throw new Error("Empty reply");
      setMessages([
        ...next,
        { role: "assistant", content: result.reply, fresh: true },
      ]);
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

  const panel = mounted && (
    <aside
      className="p2-chat"
      data-state={open ? "open" : "closed"}
      role="dialog"
      aria-modal="false"
      aria-label={t.assistant}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      <div className="p2-chat-head">
        <Image
          className="p2-avatar"
          src="/ouss-logo.png"
          width={40}
          height={40}
          alt=""
        />
        <div>
          <strong>{t.assistant}</strong>
          <span>
            <i className="p2-online" /> {t.assistantStatus}
          </span>
        </div>
        <button type="button" onClick={close} aria-label={t.close}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
      <div className="p2-chat-body" ref={scroll} aria-live="polite">
        <p className="p2-chat-note">{t.assistantDesc}</p>
        {!messages.length && (
          <div className="p2-chat-suggestions">
            {suggestions.map((question, i) => (
              <button
                key={question}
                type="button"
                style={idx(i)}
                disabled={busy}
                onClick={() => void sendMessage(question)}
              >
                {question}
                <span aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`p2-msg p2-msg-${m.role}`}>
            {m.role === "assistant" && (
              <Image
                className="p2-avatar p2-avatar-sm"
                src="/ouss-logo.png"
                width={26}
                height={26}
                alt=""
              />
            )}
            {m.role === "assistant" ? (
              <div className="p2-bubble">
                <Reply text={m.content} animate={!!m.fresh} onGrow={toBottom} />
              </div>
            ) : (
              <p>{m.content}</p>
            )}
          </div>
        ))}
        {busy && (
          <div className="p2-msg p2-msg-assistant" aria-label={t.loading}>
            <Image
              className="p2-avatar p2-avatar-sm"
              src="/ouss-logo.png"
              width={26}
              height={26}
              alt=""
            />
            <p className="p2-typing" aria-hidden="true">
              <i />
              <i />
              <i />
            </p>
          </div>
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
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path
              d="M5 12h14M13 6l6 6-6 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </form>
    </aside>
  );
  return { panel, sendMessage, busy, open, openChat };
}

/* ------------------------------------------------------------------ page */

export default function Page({ initialLang = "en" }: { initialLang?: Lang }) {
  const lang = initialLang;
  const sceneRoot = useRef<HTMLDivElement>(null);
  useScrollScenes(sceneRoot);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState("");
  const [armed, setArmed] = useState(false);
  const [activeSection, setActiveSection] = useState("top");
  const { panel, sendMessage, busy, open: chatOpen, openChat } = useCompanion({
    lang,
  });
  const t = translations[lang];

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
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    localStorage.setItem("p2-language", lang);
    return () => {
      document.documentElement.dir = "ltr";
      document.documentElement.lang = "en";
    };
  }, [lang]);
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
      ref={sceneRoot}
      className={body.variable + " p2" + (armed ? " armed" : "")}
      dir={lang === "ar" ? "rtl" : "ltr"}
    >
      <a className="p2-skip" href="#main">
        {t.skipContent}
      </a>
      <header
        className="p2-mast"
        data-compact={activeSection !== "top" && !menu}
        data-solid={activeSection !== "top" || menu}
      >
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
          <SoundButton
            onLabel={t.soundOn}
            offLabel={t.soundOff}
            title={t.sound}
          />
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
            {t.talk} <span aria-hidden="true">↗</span>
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
        <div className="hero-scene" data-scene="hero" id="top">
        <section className="hero">
          <Portrait lang={lang} />
          <div className="lead">
            <p className="caption" data-load style={idx(0)}>
              {t.eyebrow}
            </p>
            <h1 data-load style={idx(1)}>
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
            <p className="summary" data-load style={idx(2)}>
              {subtitle}
            </p>
            <form
              className="p2-ask"
              data-load
              style={idx(3)}
              onSubmit={(event) => {
                event.preventDefault();
                openChat();
                if (query.trim() && !busy) {
                  void sendMessage(query);
                  setQuery("");
                }
              }}
            >
              <svg
                width="20"
                height="20"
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
            <div className="quick" data-load style={idx(4)}>
              <a href="#work">{t.seeWork} ↓</a>
              <a href={`/cv${lang}-software.pdf`} download>
                {t.resume} ↗
              </a>
            </div>
          </div>
        </section>

        </div>

        <PortfolioSections lang={lang} />
      </main>
      <footer className="p2-footer">
        <span>© 2026 Oussama Benberkane</span>
        <a href="#top">{home} ↑</a>
      </footer>
      {activeSection !== "top" && !chatOpen && (
        <button className="p2-ai-launch" onClick={openChat}>
          <span className="p2-spark" aria-hidden="true">
            ✦
          </span>
          {t.assistant}
        </button>
      )}
      {panel}
    </div>
  );
}

// Keep static portfolio content out of chat, navigation, and input updates.
const PortfolioSections = memo(function PortfolioSections({ lang }: { lang: Lang }) {
  const t = translations[lang];
  return (
    <>
        <section id="work" aria-label={t.nav[0]}>
          <div className="pair">
            {main.map((p, i) => (
              <div className="project-scene" data-scene="project" key={p.title} style={idx(i)}>
              <Link
                href={"/projects/" + projectSlug(p.title)}
                className="main-card"
                style={idx(i)}
              >
                <div className="main-media">
                  {p.video ? (
                    <LoopVideo
                      src={p.video}
                      poster={p.poster!}
                      label={p.title}
                    />
                  ) : (
                    <Image
                      src="/projects/sila-cover.webp"
                      fill
                      alt=""
                      sizes="100vw"
                    />
                  )}
                </div>
                <div className="main-copy">
                  <p className="caption">
                    {t.mainLabel} / {p.year}
                  </p>
                  <h2>{p.title.replace(" Platform", "")}</h2>
                  <p className="main-text">{projectSummaries[lang][p.title]}</p>
                  {p.metric && (
                    <p className="metric">
                      <b>{p.metric.value}</b>{" "}
                      {t.metrics[p.metric.label] ?? p.metric.label}
                    </p>
                  )}
                  <ul className="chips">
                    {p.stack.slice(0, 4).map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                  <span className="cta">
                    {t.viewCase} <i aria-hidden="true">↗</i>
                  </span>
                </div>
              </Link>
              </div>
            ))}
          </div>

          <div className="gallery band">
            <div className="band-in">
              <header className="sec-head" data-reveal>
                <p className="caption">{t.projectsLabel}</p>
                <h2>{t.projectsTitle}</h2>
              </header>
              <div className="projects">
                {others.map((p, i) => (
                  <article
                    key={p.title}
                    className="card"
                    data-depth
                    data-reveal
                    style={idx(i % 4)}
                  >
                    <Link href={"/projects/" + projectSlug(p.title)}>
                      <div className="preview">
                        {p.video ? (
                          <LoopVideo
                            src={p.video}
                            poster={p.poster!}
                            label={p.title}
                          />
                        ) : (
                          <Image
                            className="project-picture"
                            data-blend-backdrop={p.blendPicture || undefined}
                            src={p.poster!}
                            fill
                            alt=""
                            sizes="(max-width:600px) 95vw, (max-width:1100px) 45vw, 24vw"
                          />
                        )}
                        <span className="peek">
                          {t.viewCase} <i aria-hidden="true">↗</i>
                        </span>
                      </div>
                      <h3>{p.title}</h3>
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
          </div>
        </section>

        <section className="p2-skills" id="skills">
          <div className="p2-skills-intro">
            <header className="sec-head" data-reveal>
              <p className="caption">{t.skillsLabel}</p>
              <h2>{t.skillsTitle}</h2>
            </header>
            <ServicesStage copy={t.services} talk={t.talk} rtl={lang === "ar"} />
          </div>
          <div className="skills-scene" data-scene="skills">
            <p className="p2-skills-text" data-reveal>{t.skillsText}</p>
            <div className="p2-layers">
              {t.systemNames.map((name, i) => (
                <article
                  className="p2-layer"
                  key={name}
                  data-reveal
                  style={idx(i)}
                >
                  <h3>{name}</h3>
                  <p>{t.systemInfo[i]}</p>
                  <strong className="p2-lead" dir="ltr">
                    {skillLayers[i].lead}
                  </strong>
                  <ul dir="ltr">
                    {skillLayers[i].tools.map((tool) => (
                      <li key={tool}>{tool}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="p2-journey band" data-drift id="journey">
          <div className="band-in">
            <header className="sec-head" data-reveal>
              <p className="caption">{t.journeyLabel}</p>
              <h2>{t.journeyTitle}</h2>
            </header>
            <ol className="p2-timeline">
              {experience.map((job, i) => (
                <li key={job.company + job.start} data-reveal style={idx(i % 4)}>
                  <span className="p2-job-period" dir="ltr">
                    {job.start} — {job.end}
                  </span>
                  <div>
                    <h3>{job.company}</h3>
                    <p>{job.role}</p>
                    <details className="p2-job-details">
                      <summary>{t.exploreRole}</summary>
                      <p>{job.summary}</p>
                      <div className="p2-layer-tags" dir="ltr">
                        {job.stack.map((tech) => (
                          <span key={tech}>{tech}</span>
                        ))}
                      </div>
                    </details>
                  </div>
                </li>
              ))}
            </ol>
            <h3 className="p2-edu-heading">{t.education}</h3>
            <div className="p2-education">
              {education.map((e) => (
                <div key={e.degree} data-reveal>
                  <span dir="ltr">
                    {e.start} — {e.end}
                  </span>
                  <strong>{e.degree}</strong>
                  <span>{e.institution}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="p2-about band" data-drift id="about">
          <div className="band-in p2-about-grid">
            <div data-reveal>
              <p className="caption">{t.aboutLabel}</p>
              <h2>{t.aboutTitle}</h2>
              <p>{t.aboutText}</p>
            </div>
            <Image
              data-reveal
              style={idx(1)}
              src="/ouss-basketball.png"
              alt="Oussama"
              width={1536}
              height={1024}
              sizes="(max-width:800px) 100vw, 40vw"
            />
          </div>
        </section>

        <section className="p2-contact band" data-drift id="contact">
          <div className="band-in">
            <div data-reveal>
              <p className="caption">{t.contactLabel}</p>
              <h2>{t.contactTitle}</h2>
              <p>{t.contactText}</p>
              <a className="p2-contact-mail" href={`mailto:${profile.email}`}>
                {t.email}
                <span>↗</span>
              </a>
            </div>
            <div className="p2-contact-links" data-reveal style={idx(1)}>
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
          </div>
        </section>
    </>
  );
});
