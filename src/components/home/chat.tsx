"use client";

// "Ask Ouss": the chat panel, its open/close animation and the answers, drawn as the
// model writes them. The conversation stays in this tab until it is closed or reset.

import dynamic from "next/dynamic";
import Image from "next/image";
import {
  type ClipboardEvent,
  createContext,
  type CSSProperties,
  type FormEvent,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import ContactForm from "@/components/contact-form";
import { dropCutMedia, mediaIn, needsRoom, type MediaMap } from "@/lib/chat-media";
import { fill, nextQuestions } from "@/lib/chat-next";
import { MAX_JOB, MAX_QUESTION, readChat } from "@/lib/chat-stream";
import { dirOf, pathFor, type Lang } from "@/lib/i18n";
import { getTrackIds } from "@/lib/track";
import type { ModelInUse } from "@/lib/chat-status";
import type { Ui } from "@/lib/translations";

const Markdown = dynamic(() => import("@/components/markdown").then((mod) => mod.Markdown));

type Message = {
  role: "user" | "assistant";
  content: string;
  media?: MediaMap;
  job?: boolean; // a pasted job offer
  ticket?: string; // to rate the answer with
  helpful?: boolean;
};
/** The project whose page the chat is on. */
export type ChatProject = { slug: string; title: string };

const WIDE_KEY = "p2-chat-wide";
const LOG_KEY = "p2-chat-log";
const OLD_JOB = 1500; // what is sent again of an offer already answered
const MODEL_POLL_MS = 15_000; // four times a minute
/** The size picked with the header's button: "1" wide, "0" small, null for neither. */
const savedSize = () => {
  try {
    return localStorage.getItem(WIDE_KEY);
  } catch {
    return null; // storage can be blocked
  }
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The conversation this tab already had, on another page or before a reload. */
function savedLog(): Message[] {
  try {
    const log: unknown = JSON.parse(sessionStorage.getItem(LOG_KEY) ?? "[]");
    return Array.isArray(log) ? log.filter((m) => typeof m?.content === "string" && typeof m.role === "string") : [];
  } catch {
    return [];
  }
}

function saveLog(messages: Message[]) {
  try {
    if (messages.length) sessionStorage.setItem(LOG_KEY, JSON.stringify(messages));
    else sessionStorage.removeItem(LOG_KEY);
  } catch {} // storage can be blocked or full
}

function Thumb({ down = false }: { down?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
      <path
        d="M7 10v10H4V10h3Zm0 0 4-7a2.2 2.2 0 0 1 2.2 2.6L12.7 9H19a2 2 0 0 1 2 2.4l-1.3 7A2 2 0 0 1 17.7 20H7"
        transform={down ? "rotate(180 12 12)" : undefined}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function JobIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d="M4 8h16v11H4zM9 8V5h6v3M4 13h16M12 12v2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type Chat = { ask: (question: string) => void; busy: boolean };
export const ChatContext = createContext<Chat>({ ask: () => {}, busy: false });

export function useCompanion({
  lang,
  ui,
  privacy,
  email,
  project,
}: {
  lang: Lang;
  ui: Ui;
  privacy: string;
  email: string;
  project?: ChatProject;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [wide, setWide] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const log = useRef<Message[]>([]); // the same, for code that runs before the next render
  const [draft, setDraft] = useState<{ text: string; media: MediaMap } | null>(null); // the answer being written
  const [job, setJob] = useState<string | null>(null); // the job offer box, when open
  const [wrote, setWrote] = useState(0); // how long the chat was when they sent a message from it
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scroll = useRef<HTMLDivElement>(null);
  const closing = useRef<number>(0);
  const field = useRef<HTMLInputElement>(null);
  // Goes up on a reset, so a reply still on its way is dropped.
  const round = useRef(0);
  const stopper = useRef<AbortController>(null);
  const held = useRef(false); // they scrolled during an answer, so leave the page where it is
  const [inUse, setInUse] = useState<ModelInUse | null>(null);

  // Which model is answering, asked while the chat is open and on screen.
  useEffect(() => {
    if (!open) return;
    const check = () => {
      if (document.hidden) return;
      fetch("/api/chat")
        .then((response) => response.json())
        .then((result: { inUse?: ModelInUse }) => result.inUse && setInUse(result.inUse))
        .catch(() => {}); // the last one stays shown
    };
    check();
    const timer = window.setInterval(check, MODEL_POLL_MS);
    return () => window.clearInterval(timer);
  }, [open]);

  // Follows the newest message down, but stops once its first line is at the
  // top, so a long answer is read from its start.
  const follow = useCallback((behavior: ScrollBehavior = "instant") => {
    const el = scroll.current;
    const newest = [...(el?.querySelectorAll(".p2-msg") ?? [])].at(-1);
    if (!el || !newest) return;
    const start = el.scrollTop + newest.getBoundingClientRect().top - el.getBoundingClientRect().top - 14;
    const top = Math.min(start, el.scrollHeight - el.clientHeight);
    if (top > el.scrollTop) el.scrollTo({ top, behavior });
  }, []);
  useEffect(() => {
    if (draft && !held.current) follow();
  }, [draft, follow]);
  useEffect(() => {
    if (!held.current) follow(reducedMotion() ? "instant" : "smooth");
  }, [messages, busy, mounted, follow]);
  // An error comes after the newest message, so go all the way down for it.
  useEffect(() => {
    if (error) scroll.current?.scrollTo({ top: scroll.current.scrollHeight });
  }, [error]);

  // On phones the chat fills what the keyboard leaves free (see .p2-chat).
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const view = window.visualViewport;
    if (!mounted || !view) return;
    const fit = () => {
      if (view.scale > 1.01) return; // zoomed in: leave the layout alone
      box.current?.style.setProperty("--view-h", `${view.height}px`);
      box.current?.style.setProperty("--view-top", `${view.offsetTop}px`);
    };
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, [mounted]);

  const show = useCallback((next: Message[]) => {
    log.current = next;
    setMessages(next);
    saveLog(next);
  }, []);
  const openChat = useCallback(() => {
    void import("@/components/markdown");
    window.clearTimeout(closing.current);
    if (savedSize() === "1") setWide(true);
    if (!log.current.length) show(savedLog());
    setMounted(true);
    setOpen(true);
  }, [show]);
  const resize = () => {
    setWide(!wide);
    try {
      localStorage.setItem(WIDE_KEY, wide ? "0" : "1");
    } catch {}
  };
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

  const reset = () => {
    round.current += 1;
    stopper.current?.abort();
    show([]);
    setDraft(null);
    setBusy(false);
    setError("");
    setJob(null);
    setWrote(0);
    setWide(savedSize() === "1");
    field.current?.focus(); // the button goes away with the messages
  };

  /** Asks for the answer to the last of these messages. */
  const send = async (next: Message[]) => {
    const asked = ++round.current;
    const current = () => asked === round.current;
    const stop = new AbortController();
    stopper.current = stop;
    held.current = false;
    show(next);
    setBusy(true);
    setError("");
    let text = "";
    let all: MediaMap = {};
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: stop.signal,
        body: JSON.stringify({
          messages: next.slice(-8).map((m, i, sent) => ({
            role: m.role,
            content: m.job && i < sent.length - 1 ? m.content.slice(0, OLD_JOB) : m.content,
            job: m.job,
          })),
          stream: true,
          lang,
          page: project?.slug,
          ...getTrackIds(),
        }),
      });
      if (response.status === 429) {
        if (current()) setError(ui.tooMany);
        return;
      }
      if (!response.ok || !response.body) throw new Error("Chat unavailable");
      let whole = false;
      for await (const event of readChat(response.body)) {
        if (!current()) return;
        if (event.type === "start") all = event.media;
        else if (event.type === "text") {
          text += event.text;
          const media = mediaIn(text, all);
          setDraft({ text, media });
          // Someone who shrank the chat keeps it small.
          if (needsRoom(text, media) && savedSize() !== "0") setWide(true);
        } else if (event.type === "done") {
          whole = true;
          setInUse(event.inUse);
          show([...next, { role: "assistant", content: event.reply, media: event.media, ticket: event.ticket }]);
        } else throw new Error("No answer");
      }
      if (!whole) throw new Error("Cut off");
    } catch {
      if (!current()) return;
      const written = dropCutMedia(text);
      if (!stop.signal.aborted) setError(ui.errors);
      else if (written) show([...next, { role: "assistant", content: written, media: mediaIn(written, all) }]);
    } finally {
      if (current()) {
        setBusy(false);
        setDraft(null);
      }
    }
  };

  const sendMessage = (value: string, isJob = false) => {
    const content = value.trim();
    if (!content || busy) return;
    if (isJob) setJob(null);
    else setInput("");
    void send([...log.current, { role: "user", content, ...(isJob && { job: true }) }]);
  };
  const retry = () => {
    const last = log.current.findLastIndex((m) => m.role === "user");
    if (last >= 0 && !busy) void send(log.current.slice(0, last + 1));
  };

  const rate = async (at: number, helpful: boolean) => {
    const { ticket, helpful: before } = log.current[at];
    const mark = (value?: boolean) =>
      show(log.current.map((m) => (m.ticket === ticket ? { ...m, helpful: value } : m)));
    mark(helpful);
    const saved = await fetch("/api/chat/rate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket, helpful }),
    }).then((response) => response.ok, () => false);
    if (!saved) mark(before);
  };

  // A text too long for the question box is most likely a job offer.
  const paste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text").trim();
    if (text.length <= MAX_QUESTION) return;
    event.preventDefault();
    setJob(text.slice(0, MAX_JOB));
  };

  const last = messages.at(-1);
  const answered = !busy && !error && last?.role === "assistant" ? last : undefined;
  const writing = wrote > 0 && wrote === messages.length; // keeps the thanks in view
  const showForm = !!answered && (writing || (!wrote && answered.content.includes(email)));
  const questions = messages.filter((m) => m.role === "user");
  const offered = !messages.length
    ? project
      ? ui.chat.page.map((question) => fill(question, project.title))
      : ui.suggestions
    : answered
      ? nextQuestions(ui.chat, {
          asked: questions.filter((m) => !m.job).map((m) => m.content),
          media: answered.media,
          job: questions.at(-1)?.job,
        })
      : [];
  const hold = () => {
    if (busy) held.current = true;
  };

  const panel = mounted && (
    <aside
      ref={box}
      className="p2-chat"
      data-wide={wide || undefined}
      data-answered={messages.some((m) => m.role === "assistant") || undefined}
      data-state={open ? "open" : "closed"}
      role="dialog"
      aria-modal="false"
      aria-label={ui.assistant}
      dir={dirOf(lang)}
    >
      <div className="p2-chat-head">
        <Image className="p2-avatar" src="/ouss-logo.png" width={40} height={40} alt="" />
        <div>
          <strong>{ui.assistant}</strong>
          <span>
            <i className="p2-online" /> {ui.assistantStatus}
          </span>
          {inUse && (
            <small>
              {ui.model} <bdi>{`${inUse.slot}/${inUse.of} · ${inUse.name}`}</bdi>
            </small>
          )}
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            className="p2-chat-reset"
            onClick={reset}
            aria-label={ui.resetChat}
            title={ui.resetChat}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <path
                d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
        <button
          type="button"
          className="p2-chat-size"
          onClick={resize}
          aria-label={wide ? ui.shrink : ui.expand}
          title={wide ? ui.shrink : ui.expand}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path
              d={wide ? "M20 10h-6V4M14 10l6-6M4 14h6v6M10 14l-6 6" : "M14 4h6v6M20 4l-6 6M10 20H4v-6M4 20l6-6"}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <button type="button" onClick={close} aria-label={ui.close}>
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
      <div
        className="p2-chat-body"
        ref={scroll}
        aria-live="polite"
        aria-busy={busy}
        onWheel={hold}
        onTouchMove={hold}
      >
        <p className="p2-chat-note">
          {ui.assistantDesc} <a href={pathFor(lang, "/privacy")}>{privacy}</a>
        </p>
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
                <Markdown text={m.content} media={m.media} lang={lang} />
                {m.ticket && (
                  <div className="p2-chat-rate">
                    {[true, false].map((helpful) => {
                      const label = helpful ? ui.chat.helpful : ui.chat.unhelpful;
                      return (
                        <button
                          key={label}
                          type="button"
                          aria-label={label}
                          title={label}
                          aria-pressed={m.helpful === helpful}
                          onClick={() => void rate(i, helpful)}
                        >
                          <Thumb down={!helpful} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : m.job ? (
              <div className="p2-chat-offer">
                <strong>{ui.chat.job.label}</strong>
                <p dir="auto">{m.content}</p>
              </div>
            ) : (
              <p>{m.content}</p>
            )}
          </div>
        ))}
        {busy && (
          <div className="p2-msg p2-msg-assistant" aria-label={draft ? undefined : ui.loading}>
            <Image
              className="p2-avatar p2-avatar-sm"
              src="/ouss-logo.png"
              width={26}
              height={26}
              alt=""
            />
            {draft ? (
              <div className="p2-bubble">
                <Markdown text={draft.text} partial media={draft.media} lang={lang} />
              </div>
            ) : (
              <p className="p2-typing" aria-hidden="true">
                <i />
                <i />
                <i />
              </p>
            )}
          </div>
        )}
        {error && (
          <div role="alert" className="p2-chat-error">
            <p>{error}</p>
            <button type="button" onClick={retry}>
              {ui.chat.retry}
            </button>
          </div>
        )}
        {showForm && (
          <div className="p2-chat-write">
            <strong>{ui.chat.write}</strong>
            <ContactForm
              lang={lang}
              t={ui.contact}
              privacy={privacy}
              email={email}
              rows={3}
              onSent={() => setWrote(log.current.length)}
            />
          </div>
        )}
        {offered.length > 0 && (
          <div className="p2-chat-suggestions" data-next={messages.length > 0 || undefined}>
            {offered.map((question, i) => (
              <button
                key={question}
                type="button"
                style={{ "--i": i } as CSSProperties}
                onClick={() => sendMessage(question)}
              >
                {question}
                <span aria-hidden="true">↗</span>
              </button>
            ))}
            {!messages.length && job === null && (
              <button
                type="button"
                data-job=""
                style={{ "--i": offered.length } as CSSProperties}
                onClick={() => setJob("")}
              >
                {ui.chat.job.open}
                <JobIcon />
              </button>
            )}
          </div>
        )}
      </div>
      {job !== null ? (
        <form
          className="p2-chat-job"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            sendMessage(job, true);
          }}
        >
          <label>
            <strong>{ui.chat.job.label}</strong>
            <textarea
              autoFocus
              rows={6}
              dir="auto"
              maxLength={MAX_JOB}
              placeholder={ui.chat.job.placeholder}
              value={job}
              onChange={(e) => setJob(e.target.value)}
            />
          </label>
          <div>
            <button type="button" onClick={() => setJob(null)}>
              {ui.chat.job.cancel}
            </button>
            <button type="submit" disabled={busy || !job.trim()}>
              {ui.chat.job.send}
            </button>
          </div>
        </form>
      ) : (
        <form
          className="p2-chat-form"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            sendMessage(input);
          }}
        >
          <button
            type="button"
            className="p2-chat-attach"
            onClick={() => setJob("")}
            aria-label={ui.chat.job.open}
            title={ui.chat.job.open}
          >
            <JobIcon />
          </button>
          <input
            ref={field}
            autoFocus
            aria-label={ui.assistantPlaceholder}
            placeholder={ui.assistantPlaceholder}
            maxLength={MAX_QUESTION}
            value={input}
            onPaste={paste}
            onChange={(e) => setInput(e.target.value)}
          />
          {busy ? (
            <button
              key="stop"
              type="button"
              onClick={() => stopper.current?.abort()}
              aria-label={ui.chat.stop}
              title={ui.chat.stop}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor" />
              </svg>
            </button>
          ) : (
            <button key="send" type="submit" disabled={!input.trim()} aria-label={ui.send}>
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
          )}
        </form>
      )}
    </aside>
  );

  const ask = (question: string) => {
    openChat();
    sendMessage(question);
  };
  return { panel, busy, open, openChat, ask };
}

/** The button that opens the chat. */
export function ChatLauncher({ ui, onClick }: { ui: Ui; onClick: () => void }) {
  return (
    <button className="p2-ai-launch" onClick={onClick}>
      <span className="p2-spark" aria-hidden="true">
        ✦
      </span>
      {ui.assistant}
    </button>
  );
}

/** The question box in the hero. */
export function AskForm({ ui, style }: { ui: Ui; style?: CSSProperties }) {
  const { ask, busy } = useContext(ChatContext);
  const [query, setQuery] = useState("");
  return (
    <form
      className="p2-ask"
      data-load
      style={style}
      onSubmit={(event) => {
        event.preventDefault();
        ask(query);
        if (!busy) setQuery("");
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
        aria-label={ui.assistantPlaceholder}
        placeholder={ui.assistantPlaceholder}
      />
      <button className="action">
        {ui.assistant} <span>→</span>
      </button>
    </form>
  );
}
