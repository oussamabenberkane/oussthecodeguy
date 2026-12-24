"use client";

// Opens the contact popup: one message box, and an optional email for a reply.
// What was typed is kept if the popup is closed or sending fails.

import { type FormEvent, type ReactNode, useId, useRef, useState } from "react";
import { dirOf, pathFor, type Lang } from "@/lib/i18n";
import { getTrackIds, trackEvent } from "@/lib/track";
import type { Ui } from "@/lib/translations";

export default function ContactButton({
  lang,
  t,
  closeLabel,
  privacy,
  email,
  className,
  children,
}: {
  lang: Lang;
  t: Ui["contact"];
  closeLabel: string;
  privacy: string;
  email: string;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const messageBox = useRef<HTMLTextAreaElement>(null);
  const replyBox = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<"" | "message" | "reply" | "failed">("");
  const [replied, setReplied] = useState(false); // did they leave an email?

  function open() {
    if (state === "sent") setState("idle");
    setError("");
    dialog.current?.showModal();
    messageBox.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "sending") return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const message = String(fields.get("message") ?? "").trim();
    const reply = String(fields.get("reply") ?? "").trim();
    if (!message) {
      setError("message");
      return messageBox.current?.focus();
    }
    if (reply && !/^\S+@\S+\.\S+$/.test(reply)) {
      setError("reply");
      return replyBox.current?.focus();
    }
    setError("");
    setState("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          reply,
          website: fields.get("website"),
          lang,
          ...getTrackIds(),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      trackEvent("contact_click", { channel: "message" });
      setReplied(!!reply);
      setState("sent");
      form.reset();
    } catch {
      setState("idle");
      setError("failed");
    }
  }

  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={open}>
        {children}
      </button>
      <dialog
        ref={dialog}
        className="p2-dialog"
        dir={dirOf(lang)}
        aria-labelledby={id + "title"}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div className="p2-dialog-in">
          <header>
            <h2 id={id + "title"}>{state === "sent" ? t.sent : t.title}</h2>
            <button type="button" aria-label={closeLabel} onClick={() => dialog.current?.close()}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </header>
          {state === "sent" && (
            <p role="status">
              {t.sentText} {!replied && t.noReply}
            </p>
          )}
          <form onSubmit={submit} noValidate hidden={state === "sent"}>
            <label htmlFor={id + "message"}>{t.message}</label>
            <textarea
              ref={messageBox}
              id={id + "message"}
              name="message"
              rows={6}
              maxLength={2000}
              dir="auto"
              required
              aria-invalid={error === "message"}
              aria-describedby={error === "message" ? id + "error" : undefined}
            />
            <label htmlFor={id + "reply"}>{t.reply}</label>
            <input
              ref={replyBox}
              id={id + "reply"}
              name="reply"
              type="email"
              dir="ltr"
              autoComplete="email"
              maxLength={200}
              aria-invalid={error === "reply"}
              aria-describedby={error === "reply" ? id + "error" : undefined}
            />
            {/* Left empty by people, filled in by form bots. */}
            <input className="p2-dialog-trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            {error && (
              <p id={id + "error"} className="p2-dialog-error" role="alert">
                {error === "message" && t.tooShort}
                {error === "reply" && t.badEmail}
                {error === "failed" && (
                  <>
                    {t.failed} <a href={`mailto:${email}`}>{email}</a>
                  </>
                )}
              </p>
            )}
            <footer>
              <button type="submit" className="action" disabled={state === "sending"}>
                {state === "sending" ? t.sending : t.send}
              </button>
              <small>
                {t.note} <a href={pathFor(lang, "/privacy")}>{privacy}</a>
              </small>
            </footer>
          </form>
        </div>
      </dialog>
    </>
  );
}
