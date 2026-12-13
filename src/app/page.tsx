"use client";

import Image from "next/image";
import { Instrument_Serif, Geist, Geist_Mono } from "next/font/google";
import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { education, experience, profile, projects } from "@/lib/portfolio";
import { getTrackIds, initTracking, trackSection } from "@/lib/track";

const display = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--f-display",
});
const body = Geist({ subsets: ["latin"], variable: "--f-body" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--f-mono" });

const CV_LANGS = [
  { code: "EN", label: "English", path: "/cven.pdf", file: "Oussama-Benberkane-CV-EN.pdf" },
  { code: "FR", label: "Français", path: "/cvfr.pdf", file: "Oussama-Benberkane-CV-FR.pdf" },
] as const;

const SECTIONS = ["work", "experience", "about", "contact"] as const;

const ASK_SUGGESTIONS = [
  "What has Ouss shipped recently?",
  "Which stack is he strongest in?",
  "Is he available for remote work?",
];

type AskMsg = { role: "user" | "assistant"; content: string };

export default function Page() {
  const [askOpen, setAskOpen] = useState(false);

  useEffect(() => {
    initTracking("page");
  }, []);

  // Report which section is in view (first-party analytics).
  useEffect(() => {
    const els = SECTIONS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => !!el
    );
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) trackSection(`page/${e.target.id}`);
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className={`${display.variable} ${body.variable} ${mono.variable} site`}>
      <a href="#work" className="skip">
        Skip to work
      </a>
      <Header onAsk={() => setAskOpen(true)} />
      <main>
        <Intro />
        <Work />
        <Experience />
        <About />
        <Contact />
      </main>
      <Footer />
      <AskDialog open={askOpen} onClose={() => setAskOpen(false)} />
    </div>
  );
}

/* ───────────────────────── Header ───────────────────────── */

function Header({ onAsk }: { onAsk: () => void }) {
  return (
    <header className="header">
      <a href="#top" className="wordmark" aria-label="Oussama Benberkane, back to top">
        Ouss
      </a>
      <nav aria-label="Sections" className="nav">
        <a href="#work">Work</a>
        <a href="#experience">Experience</a>
        <a href="#about">About</a>
        <a href="#contact">Contact</a>
        <button type="button" onClick={onAsk} className="nav-ask">
          Ask
        </button>
      </nav>
    </header>
  );
}

/* ───────────────────────── Intro ───────────────────────── */

function Intro() {
  return (
    <section id="top" className="intro" aria-label="Introduction">
      <div className="intro-id rise" style={{ ["--d" as string]: "0ms" }}>
        <Image
          src="/ouss.png"
          alt="Portrait of Oussama Benberkane"
          width={96}
          height={96}
          priority
          className="portrait"
        />
        <div>
          <p className="intro-name">{profile.name}</p>
          <p className="muted">
            {profile.role} · {profile.location}
          </p>
        </div>
      </div>
      <h1 className="headline rise" style={{ ["--d" as string]: "120ms" }}>
        I build full-stack products and put AI to work where it <em>earns its place</em>.
      </h1>
      <p className="lede rise" style={{ ["--d" as string]: "240ms" }}>
        {profile.tagline}
      </p>
      {profile.available ? (
        <p className="status rise" style={{ ["--d" as string]: "340ms" }}>
          <span className="dot" aria-hidden />
          Available for remote work
        </p>
      ) : null}
    </section>
  );
}

/* ───────────────────────── Work ───────────────────────── */

function firstSentence(s: string) {
  const m = s.match(/^.*?[.!?](?=\s|$)/);
  return m ? m[0] : s;
}

function Work() {
  return (
    <section id="work" className="section" aria-labelledby="work-h">
      <h2 id="work-h" className="section-title">
        Selected work
      </h2>
      <ul className="list">
        {projects.map((p) => {
          const inner = (
            <>
              <span className="row-year mono">{p.year}</span>
              <span className="row-main">
                <span className="row-title">{p.title}</span>
                <span className="row-text">{firstSentence(p.blurb)}</span>
                <span className="row-meta mono">{p.stack.slice(0, 4).join(", ")}</span>
              </span>
            </>
          );
          return (
            <li key={p.title}>
              {p.href ? (
                <a
                  href={p.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="row row-link"
                  aria-label={`${p.title} (opens in a new tab)`}
                >
                  {inner}
                </a>
              ) : (
                <div className="row">{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ───────────────────────── Experience ───────────────────────── */

function yearRange(start: string, end: string) {
  const from = start.replace(/^\w+\s/, "");
  if (end === "Present") return `${from}–now`;
  const to = end.replace(/^\w+\s/, "");
  return from === to ? from : `${from}–${to}`;
}

function Experience() {
  return (
    <section id="experience" className="section" aria-labelledby="exp-h">
      <h2 id="exp-h" className="section-title">
        Experience
      </h2>
      <ul className="list">
        {experience.map((e) => (
          <li key={`${e.company}-${e.start}`} className="row">
            <span className="row-year mono">
              {yearRange(e.start, e.end)}
            </span>
            <span className="row-main">
              <span className="row-title">
                {e.role}, {e.company}
              </span>
              <span className="row-text">{e.summary}</span>
              <span className="row-meta mono">{e.stack.join(", ")}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────────────────── About ───────────────────────── */

function About() {
  return (
    <section id="about" className="section" aria-labelledby="about-h">
      <h2 id="about-h" className="section-title">
        About
      </h2>
      <div className="prose">
        <p>
          I&apos;m a full-stack engineer in Béjaïa, Algeria, working remotely with teams in Europe
          and the Gulf. I started on the backend with Java and Spring Boot, and now ship whole
          products: data model, API and interface, with AI integrated where it removes real work.
        </p>
        <p>
          I like small, observable releases, clear code and interfaces that load fast. I&apos;ve
          also taught object-oriented programming at university.
        </p>
      </div>
      <ul className="list list-tight">
        {education.map((e) => (
          <li key={e.degree} className="row">
            <span className="row-year mono">{e.end.replace(/^\w+\s/, "")}</span>
            <span className="row-main">
              <span className="row-title">{e.degree}</span>
              <span className="row-text">
                {e.institution}
                {e.grade ? `, graduated ${e.grade}` : ""}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────────────────── Contact ───────────────────────── */

function Contact() {
  const others = profile.social.filter((s) => s.label !== "Email");
  return (
    <section id="contact" className="section" aria-labelledby="contact-h">
      <h2 id="contact-h" className="section-title">
        Contact
      </h2>
      <a href={`mailto:${profile.email}`} className="email">
        {profile.email}
      </a>
      <ul className="links">
        {others.map((s) => (
          <li key={s.label}>
            <a href={s.href} target="_blank" rel="noopener noreferrer">
              {s.label}
            </a>
          </li>
        ))}
        {CV_LANGS.map((l) => (
          <li key={l.code}>
            <a href={l.path} download={l.file} aria-label={`Download CV, ${l.label} (PDF)`}>
              CV ({l.code})
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <a href="#top">Back to top</a>
      {/* quiet portal to the operator console — reads as a plain © mark */}
      <a href="/admin" aria-label="Admin dashboard" className="copyright">
        © 2026 {profile.name}
      </a>
    </footer>
  );
}

/* ───────────────────────── Ask Ouss ───────────────────────── */

function renderInline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+|mailto:[^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={m.index}>{m[1]}</strong>);
    else
      out.push(
        <a key={m.index} href={m[3]} target="_blank" rel="noopener noreferrer">
          {m[2]}
        </a>
      );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Markdown({ source }: { source: string }) {
  const blocks = source.trim().split(/\n{2,}/);
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
          return (
            <ul key={i}>
              {lines.map((l, j) => (
                <li key={j}>{renderInline(l.replace(/^\s*[-*]\s+/, ""))}</li>
              ))}
            </ul>
          );
        }
        return <p key={i}>{renderInline(b.replace(/^#+\s*/, ""))}</p>;
      })}
    </>
  );
}

function AskDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [messages, setMessages] = useState<AskMsg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, loading]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const send = useCallback(
    async (raw: string) => {
      const content = raw.trim();
      if (!content || loading) return;
      setError(null);
      const next: AskMsg[] = [...messages, { role: "user", content }];
      setMessages(next);
      setInput("");
      setLoading(true);
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: next, ...getTrackIds() }),
          signal: ac.signal,
        });
        if (!res.ok) {
          setError(
            res.status === 429
              ? "You're sending messages too fast. Wait a moment, then try again."
              : "The answer didn't load. Try again."
          );
          return;
        }
        const data = (await res.json().catch(() => null)) as { reply?: string } | null;
        const reply = (data?.reply ?? "").toString();
        if (!reply.trim()) {
          setError("The answer didn't load. Try again.");
          return;
        }
        setMessages([...next, { role: "assistant", content: reply }]);
      } catch {
        if (!ac.signal.aborted) setError("The answer didn't load. Try again.");
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    },
    [loading, messages]
  );

  const onKey = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="ask"
      aria-labelledby="ask-h"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="ask-inner">
        <div className="ask-head">
          <h2 id="ask-h">Ask about Ouss</h2>
          <button type="button" onClick={onClose} className="ask-close" aria-label="Close">
            Close
          </button>
        </div>
        <div ref={listRef} className="ask-list" aria-live="polite">
          {messages.length === 0 ? (
            <div className="ask-empty">
              <p className="muted">Answers come from the work and experience on this page.</p>
              {ASK_SUGGESTIONS.map((q) => (
                <button key={q} type="button" className="chip" onClick={() => void send(q)}>
                  {q}
                </button>
              ))}
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "msg msg-user" : "msg"}>
                {m.role === "user" ? m.content : <Markdown source={m.content} />}
              </div>
            ))
          )}
          {loading ? <div className="msg muted">Thinking…</div> : null}
          {error ? (
            <p role="alert" className="ask-error">
              {error}
            </p>
          ) : null}
        </div>
        <form
          className="ask-form"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            rows={1}
            maxLength={500}
            placeholder="Ask a question"
            aria-label="Your question"
          />
          <button type="submit" disabled={!input.trim() || loading}>
            Send
          </button>
        </form>
      </div>
    </dialog>
  );
}
