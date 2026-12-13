"use client";

import Image from "next/image";
import { Instrument_Serif, Geist, Geist_Mono } from "next/font/google";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { bio, education, experience, profile, projects, pullQuote, stack } from "@/lib/portfolio";
import type { Project } from "@/lib/portfolio";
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

const SECTIONS = ["work", "career", "profile", "contact"] as const;

const ASK_SUGGESTIONS = [
  "What has Ouss shipped recently?",
  "Which stack is he strongest in?",
  "Is he available for remote work?",
];

type AskMsg = { role: "user" | "assistant"; content: string };

const features = projects.filter((p) => p.feature && p.video);
const indexed = projects
  .filter((p) => !features.includes(p))
  .sort((a, b) => Number(b.year) - Number(a.year));

/* Subscribes to the OS reduced-motion setting. */
function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );
}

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
      <main>
        <Cover />
        <Features />
        <Index />
        <Career />
        <Profile />
        <Contact />
      </main>
      <Footer />
      <button type="button" className="ask-fab" onClick={() => setAskOpen(true)}>
        Ask Ouss
      </button>
      <AskDialog open={askOpen} onClose={() => setAskOpen(false)} />
    </div>
  );
}

/* ───────────────────────── Cover ───────────────────────── */

const d = (ms: number) => ({ ["--d" as string]: `${ms}ms` });

function CvLinks() {
  return (
    <>
      {CV_LANGS.map((l) => (
        <a
          key={l.code}
          href={l.path}
          download={l.file}
          className="btn btn-line"
          aria-label={`Download CV, ${l.label} (PDF)`}
        >
          CV <span className="mono">{l.code}</span>
        </a>
      ))}
    </>
  );
}

function Cover() {
  return (
    <section id="top" className="cover" aria-label="Cover">
      <div className="wrap cover-in">
        <header className="mast load" style={d(0)}>
          <p className="mast-name">{profile.name}</p>
          <p className="mast-line mono">Full-stack engineer · Béjaïa, UTC+1 · Remote with Europe and the Gulf</p>
          <nav aria-label="Sections" className="mast-nav">
            <a href="#work">Work</a>
            <a href="#career">Career</a>
            <a href="#profile">Profile</a>
            <a href="#contact">Contact</a>
          </nav>
        </header>

        <h1 className="cover-h">
          <span className="sr-only">{profile.name}: </span>
          <span className="ln ln-serif" aria-hidden>
            <span className="ln-i load-line" style={d(120)}>Whole products,</span>
          </span>
          <span className="ln ln-sans" aria-hidden>
            <span className="ln-i load-line" style={d(240)}>one engineer,</span>
          </span>
          <span className="ln ln-serif ln-it" aria-hidden>
            <span className="ln-i load-line" style={d(360)}>no hand-offs.</span>
          </span>
          <span className="sr-only">Whole products, one engineer, no hand-offs.</span>
        </h1>

        <Image
          src="/ouss.png"
          alt="Oussama Benberkane at his desk"
          width={900}
          height={900}
          priority
          sizes="(max-width: 52rem) 100vw, 44vw"
          className="cover-photo load-photo"
          style={d(250)}
        />

        <div className="cover-foot load" style={d(560)}>
          {profile.available ? (
            <p className="avail">
              <span className="dot" aria-hidden />
              Available for remote work
            </p>
          ) : null}
          <div className="cover-actions">
            <a href={`mailto:${profile.email}`} className="btn btn-solid">
              Email me
            </a>
            <CvLinks />
          </div>
        </div>
        <p className="cover-cap mono load" style={d(700)}>
          The author, at the desk.
        </p>
      </div>
    </section>
  );
}

/* ───────────────────────── Features ───────────────────────── */

function Clip({ project }: { project: Project }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const reduce = useReducedMotion();
  const [hot, setHot] = useState(false); // hover or focus
  const [pinned, setPinned] = useState(false); // explicit play button
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const playing = seen && (pinned || (hot && !reduce));

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (playing) v.play().catch(() => {});
    else v.pause();
  }, [playing]);

  return (
    <div
      ref={box}
      className={`clip${playing ? " is-playing" : ""}`}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHot(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHot(false)}
      onFocus={() => setHot(true)}
      onBlur={() => setHot(false)}
    >
      <video
        ref={ref}
        src={project.video}
        poster={project.poster}
        muted
        loop
        playsInline
        preload="none"
        aria-hidden
        tabIndex={-1}
        />
      <button
        type="button"
        className="clip-btn mono"
        aria-pressed={pinned}
        onClick={() => setPinned((v) => !v)}
      >
        <span aria-hidden>{pinned ? "❚❚" : "▶"}</span>
        {pinned ? "Pause clip" : "Play clip"}
        <span className="sr-only"> of {project.title}</span>
      </button>
    </div>
  );
}

function Feature({ p, i }: { p: Project; i: number }) {
  const layout = ["a", "b", "c"][i % 3];
  const name = p.title.replace(/ Platform$/, "");
  return (
    <article className={`feat feat-${layout}`} aria-labelledby={`feat-${i}`}>
      <div className="wrap feat-grid">
        <div className="feat-media">
          <figure>
            <Clip project={p} />
            <figcaption className="mono">{p.caption}</figcaption>
          </figure>
        </div>
        <div className="feat-text">
          <h3 id={`feat-${i}`} className="feat-title">
            {name}
          </h3>
          <p className="feat-story">{p.story}</p>
          {p.metric ? (
            <p className="feat-stat">
              <span className={`feat-num${p.metric.value.length > 5 ? " feat-num-sm" : ""}`}>{p.metric.value}</span>
              <span className="feat-label">{p.metric.label}</span>
            </p>
          ) : null}
          <p className="feat-stack mono">{p.stack.join(" · ")}</p>
          {p.href ? (
            <a
              href={p.href}
              target="_blank"
              rel="noopener noreferrer"
              className="feat-link"
              aria-label={`Visit ${name} (opens in a new tab)`}
            >
              Visit {p.href.replace(/^https?:\/\//, "")} <span aria-hidden>↗</span>
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function Features() {
  return (
    <section id="work" aria-label="Featured work" className="features">
      {features.map((p, i) => (
        <Feature key={p.title} p={p} i={i} />
      ))}
    </section>
  );
}

/* ───────────────────────── Index ───────────────────────── */

function Index() {
  return (
    <section className="wrap index" aria-labelledby="index-h">
      <div className="index-head">
        <h2 id="index-h" className="h2">
          {numberWord(projects.length)} things shipped, all still running.
        </h2>
        <p className="index-dek">
          {numberWord(features.length)} got the long read above. The other {numberWord(indexed.length).toLowerCase()} get a line each.
        </p>
      </div>
      <ul className="index-list">
        {indexed.map((p) => {
          const inner = (
            <>
              <span className="ix-year mono">{p.year}</span>
              <span className="ix-title">{p.title}</span>
              <span className="ix-line">{p.line}</span>
              {p.href ? (
                <span className="ix-go" aria-hidden>
                  ↗
                </span>
              ) : null}
            </>
          );
          return (
            <li key={p.title}>
              {p.href ? (
                <a
                  href={p.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ix"
                  aria-label={`${p.title}: ${p.line} (opens in a new tab)`}
                >
                  {inner}
                </a>
              ) : (
                <div className="ix">{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function numberWord(n: number) {
  const w = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
  return w[n] ?? String(n);
}

/* ───────────────────────── Career ───────────────────────── */

function Career() {
  return (
    <section id="career" className="wrap career" aria-labelledby="career-h">
      <h2 id="career-h" className="h2">
        {numberWord(experience.length)} roles and {numberWord(education.length).toLowerCase()} degrees, newest first.
      </h2>
      <ol className="ledger">
        {experience.map((e) => (
          <li key={`${e.company}-${e.start}`} className="lg">
            <p className="lg-when mono">
              {e.start} – {e.end}
            </p>
            <div className="lg-main">
              <h3 className="lg-role">
                {e.role}, {e.company}
              </h3>
              <p className="lg-where mono">{e.location}</p>
              <p className="lg-sum">{e.summary}</p>
              <details className="lg-more">
                <summary>
                  <span className="mono">Details</span>
                </summary>
                <ul>
                  {e.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <p className="lg-stack mono">{e.stack.join(" · ")}</p>
              </details>
            </div>
          </li>
        ))}
        {education.map((e) => (
          <li key={e.degree} className="lg lg-edu">
            <p className="lg-when mono">
              {e.start} – {e.end}
            </p>
            <div className="lg-main">
              <h3 className="lg-role">
                {e.degree}, {e.institution}
              </h3>
              <p className="lg-where mono">{e.grade ? `Graduated ${e.grade}` : "Education"}</p>
              {e.thesis ? <p className="lg-sum">Thesis: {e.thesis}</p> : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ───────────────────────── Profile ───────────────────────── */

function Profile() {
  return (
    <section id="profile" className="wrap profile" aria-labelledby="profile-h">
      <h2 id="profile-h" className="h2">
        Backend first, now the whole product.
      </h2>
      <div className="profile-grid">
        <div className="profile-body">
          {bio.map((t, i) => (
            <p key={i}>{t}</p>
          ))}
          <p className="profile-stack mono">{stack.join(" · ")}</p>
        </div>
        <figure className="pull">
          <blockquote>{pullQuote}</blockquote>
        </figure>
      </div>
    </section>
  );
}

/* ───────────────────────── Contact ───────────────────────── */

function Contact() {
  const others = profile.social.filter((s) => s.label !== "Email");
  const [user, host] = profile.email.split("@");
  return (
    <section id="contact" className="wrap contact" aria-labelledby="contact-h">
      <h2 id="contact-h" className="contact-lead">
        Write to me.
      </h2>
      <a href={`mailto:${profile.email}`} className="email" aria-label={`Email ${profile.email}`}>
        {user}
        <wbr />@{host}
      </a>
      <ul className="links">
        {others.map((s) => (
          <li key={s.label}>
            <a href={s.href} target="_blank" rel="noopener noreferrer">
              {s.label}
              <span className="sr-only"> (opens in a new tab)</span>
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
      <div className="wrap footer-in">
        <a href="#top">Back to top</a>
        {/* quiet portal to the operator console — reads as a plain © mark */}
        <a href="/admin" aria-label="Admin dashboard" className="copyright">
          © 2026 {profile.name}
        </a>
      </div>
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
