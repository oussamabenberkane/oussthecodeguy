"use client";

// "Ask Ouss": the chat panel, its open/close animation and the word-by-word reply.

import dynamic from "next/dynamic";
import Image from "next/image";
import {
  createContext,
  type CSSProperties,
  type FormEvent,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { needsRoom, type MediaMap } from "@/lib/chat-media";
import { dirOf, pathFor, type Lang } from "@/lib/i18n";
import { getTrackIds } from "@/lib/track";
import type { ModelInUse } from "@/lib/chat-status";
import type { Ui } from "@/lib/translations";

const Markdown = dynamic(() => import("@/components/markdown").then((mod) => mod.Markdown));

type Message = { role: "user" | "assistant"; content: string; media?: MediaMap; fresh?: boolean };

const WIDE_KEY = "p2-chat-wide";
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

function Reply({
  text,
  media,
  lang,
  animate,
  onGrow,
}: {
  text: string;
  media?: MediaMap;
  lang: Lang;
  animate: boolean;
  onGrow: () => void;
}) {
  const words = text.split(/(\s+)/);
  const step = Math.max(2, Math.ceil(words.length / 140)); // four seconds at most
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
        return n + step;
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
      media={media}
      lang={lang}
    />
  );
}

type Chat = { ask: (question: string) => void; busy: boolean };
export const ChatContext = createContext<Chat>({ ask: () => {}, busy: false });

export function useCompanion({ lang, ui, privacy }: { lang: Lang; ui: Ui; privacy: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [wide, setWide] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scroll = useRef<HTMLDivElement>(null);
  const closing = useRef<number>(0);
  const field = useRef<HTMLInputElement>(null);
  // Goes up on a reset, so a reply still on its way is dropped.
  const round = useRef(0);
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
  const onGrow = useCallback(() => follow(), [follow]);
  useEffect(() => {
    follow(reducedMotion() ? "instant" : "smooth");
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

  const openChat = useCallback(() => {
    void import("@/components/markdown");
    window.clearTimeout(closing.current);
    if (savedSize() === "1") setWide(true);
    setMounted(true);
    setOpen(true);
  }, []);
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
    setMessages([]);
    setBusy(false);
    setError("");
    setWide(savedSize() === "1");
    field.current?.focus(); // the button goes away with the messages
  };

  const sendMessage = async (value: string) => {
    if (!value.trim() || busy) return;
    const message = value.trim();
    const next = [...messages, { role: "user", content: message } as Message];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError("");
    const asked = round.current;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next.slice(-8).map(({ role, content }) => ({ role, content })),
          ...getTrackIds(),
        }),
      });
      if (response.status === 429) {
        if (asked === round.current) setError(ui.tooMany);
        return;
      }
      if (!response.ok) throw new Error("Chat unavailable");
      const result = (await response.json()) as { reply?: string; media?: MediaMap; inUse?: ModelInUse };
      if (!result.reply) throw new Error("Empty reply");
      if (result.inUse) setInUse(result.inUse);
      if (asked !== round.current) return;
      // Someone who shrank the chat keeps it small.
      if (needsRoom(result.reply, result.media) && savedSize() !== "0") setWide(true);
      setMessages([...next, { role: "assistant", content: result.reply, media: result.media, fresh: true }]);
    } catch {
      if (asked === round.current) setError(ui.errors);
    } finally {
      if (asked === round.current) setBusy(false);
    }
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
      <div className="p2-chat-body" ref={scroll} aria-live="polite">
        <p className="p2-chat-note">
          {ui.assistantDesc} <a href={pathFor(lang, "/privacy")}>{privacy}</a>
        </p>
        {!messages.length && (
          <div className="p2-chat-suggestions">
            {ui.suggestions.map((question, i) => (
              <button
                key={question}
                type="button"
                style={{ "--i": i } as CSSProperties}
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
                <Reply
                  text={m.content}
                  media={m.media}
                  lang={lang}
                  animate={!!m.fresh}
                  onGrow={onGrow}
                />
              </div>
            ) : (
              <p>{m.content}</p>
            )}
          </div>
        ))}
        {busy && (
          <div className="p2-msg p2-msg-assistant" aria-label={ui.loading}>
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
          ref={field}
          autoFocus
          aria-label={ui.assistantPlaceholder}
          placeholder={ui.assistantPlaceholder}
          maxLength={500}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" disabled={busy || !input.trim()} aria-label={ui.send}>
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

  const ask = (question: string) => {
    openChat();
    void sendMessage(question);
  };
  return { panel, busy, open, openChat, ask };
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
