"use client";

// One message box and an optional email for a reply. Used by the contact popup and
// by the chat. What was typed is kept when sending fails.

import { type FormEvent, useId, useRef, useState } from "react";
import { pathFor, type Lang } from "@/lib/i18n";
import { getTrackIds, trackEvent } from "@/lib/track";
import type { Ui } from "@/lib/translations";

export default function ContactForm({
  lang,
  t,
  privacy,
  email,
  rows = 6,
  onSent,
}: {
  lang: Lang;
  t: Ui["contact"];
  privacy: string;
  email: string;
  rows?: number;
  onSent?: () => void;
}) {
  const id = useId();
  const messageBox = useRef<HTMLTextAreaElement>(null);
  const replyBox = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<"" | "message" | "reply" | "failed">("");
  const [replied, setReplied] = useState(false); // did they leave an email?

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
      onSent?.();
      form.reset();
    } catch {
      setState("idle");
      setError("failed");
    }
  }

  return (
    <>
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
          rows={rows}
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
    </>
  );
}
