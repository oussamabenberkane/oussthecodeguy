"use client";

// Writes an email: rough notes in, a structured email out, then Send. The AI
// works on the same text box, so it can be edited, restructured or undone, and
// nothing leaves until Send is pressed.

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { languageOf, personalEmail, signatureHtml } from "@/lib/email-template";
import type { Lang } from "@/lib/i18n";
import { send } from "../client";
import { onPhone, SheetHead } from "../phone";

type Busy = "" | "draft" | "send";
/** The message being answered. `lang` is the site language it was written on. */
type Reply = { id: string; to: string; lang?: Lang };

/** Opens the composer: under the button, or over the whole screen on a phone. What was typed survives closing it. */
export function EmailButton({
  label,
  sender,
  reply,
  primary = false,
}: {
  label: string;
  /** The Gmail address it goes out from, or null while sending isn't set up. */
  sender: string | null;
  reply?: Reply;
  primary?: boolean;
}) {
  const [open, setOpen] = useState<boolean | null>(null); // null: never opened
  const panel = useId();
  const sheet = useRef<HTMLDivElement>(null);
  return (
    <>
      <button
        type="button"
        className="adm-btn"
        data-primary={primary && !open ? "" : undefined}
        aria-expanded={!!open}
        aria-controls={panel}
        onClick={() => {
          if (!onPhone()) return setOpen(!open);
          setOpen(true);
          sheet.current?.showPopover();
        }}
      >
        {open ? "Close" : label}
      </button>
      <div
        ref={sheet}
        id={panel}
        popover="auto"
        className="adm-sheet adm-compose"
        data-open={open || undefined}
        onToggle={(e) => {
          if (e.target === e.currentTarget && e.newState === "closed") setOpen(false);
        }}
      >
        <SheetHead title={reply ? `Reply to ${reply.to}` : label} target={panel} />
        {open !== null && <Composer sender={sender} reply={reply} />}
      </div>
    </>
  );
}

function Composer({ sender, reply }: { sender: string | null; reply?: Reply }) {
  const router = useRouter();
  const [to, setTo] = useState(reply?.to ?? "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [signed, setSigned] = useState(true);
  const [before, setBefore] = useState<{ subject: string; body: string } | null>(null);
  const [busy, setBusy] = useState<Busy>("");
  const [note, setNote] = useState<{ text: string; bad?: boolean; sent?: boolean } | null>(null);
  const first = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const line = useRef<HTMLParagraphElement>(null);
  const refresh = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    first.current?.focus();
    return () => clearTimeout(refresh.current);
  }, []);
  // Sending a reply folds the form away, which can leave this line off-screen.
  useEffect(() => {
    if (note?.sent) line.current?.scrollIntoView({ block: "nearest" });
  }, [note]);

  const structure = async () => {
    setBusy("draft");
    setNote(null);
    const res = await send("/api/admin/email/draft", "POST", { id: reply?.id, subject, text: body });
    setBusy("");
    if (!res.ok) return setNote({ text: res.error, bad: true });
    const draft = res.data as { subject: string; body: string };
    setBefore({ subject, body });
    setSubject(draft.subject);
    setBody(draft.body);
    setNote({ text: "Read it through before you send it." });
  };

  const submit = async () => {
    setBusy("send");
    setNote(null);
    const res = await send("/api/admin/email", "POST", { id: reply?.id, to, subject, body, signed });
    setBusy("");
    if (!res.ok) return setNote({ text: res.error, bad: true });
    setNote({ text: `Sent to ${to}. There's a copy in your Gmail Sent folder.`, sent: true });
    setSubject("");
    setBody("");
    setBefore(null);
    setSigned(true);
    if (reply) refresh.current = setTimeout(() => router.refresh(), 3000); // it moves to Done
    else setTo("");
  };

  const written = body.trim() !== "";
  const ready = written && subject.trim() !== "" && to.trim() !== "";
  const lang = languageOf(body, reply?.lang); // the server picks it the same way
  const { text } = personalEmail({ body, lang, signed });
  const gmail = `https://mail.google.com/mail/?${new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body: text })}`;

  const status = (
    <p
      ref={line}
      className="adm-msg"
      role={note?.bad ? "alert" : "status"}
      data-bad={note?.bad ? "" : undefined}
      data-sent={note?.sent ? "" : undefined}
    >
      {note?.text}
    </p>
  );
  if (reply && note?.sent) return status;

  return (
    // Only the Send button sends: Enter in a field must not.
    <form onSubmit={(e) => e.preventDefault()} aria-busy={busy !== ""}>
      {!reply && (
        <label>
          <span>To</span>
          <input
            ref={first}
            type="email"
            className="adm-input"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="name@company.com"
            maxLength={254}
            readOnly={busy !== ""}
            required
            dir="ltr"
          />
        </label>
      )}
      <label>
        <span>Subject</span>
        <input
          className="adm-input"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Leave empty and the AI writes one"
          maxLength={200}
          readOnly={busy !== ""}
          required
          dir="auto"
        />
      </label>
      <label>
        <span>Email</span>
        <textarea
          ref={reply ? first : undefined}
          className="adm-input"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write it roughly, in any language. For example: thanks, sounds interesting, free Tuesday after 2pm, ask about the team"
          rows={9}
          maxLength={5000}
          readOnly={busy !== ""}
          required
          dir="auto"
        />
      </label>
      <div className="adm-compose-signature">
        <label>
          <input
            type="checkbox"
            checked={signed}
            disabled={busy !== ""}
            onChange={(e) => setSigned(e.target.checked)}
          />
          Add my signature
        </label>
        {signed ? (
          // inert: a click on a link in it would leave the page and lose the draft.
          <div inert dangerouslySetInnerHTML={{ __html: signatureHtml(lang) }} />
        ) : (
          <p>The email ends with your name only.</p>
        )}
      </div>
      <div className="adm-compose-actions">
        <button
          type="button"
          className="adm-btn"
          data-primary={ready ? undefined : ""}
          disabled={!written || busy !== ""}
          onClick={structure}
        >
          {busy === "draft" ? "Writing…" : "Structure with AI"}
        </button>
        {before && (
          <button
            type="button"
            className="adm-btn"
            data-quiet=""
            disabled={busy !== ""}
            onClick={() => {
              setSubject(before.subject);
              setBody(before.body);
              setBefore(null);
              setNote(null);
            }}
          >
            Undo
          </button>
        )}
        {sender ? (
          <button
            type="button"
            className="adm-btn"
            data-primary={ready ? "" : undefined}
            disabled={!ready || busy !== ""}
            onClick={submit}
          >
            {busy === "send" ? "Sending…" : reply ? `Send to ${reply.to}` : "Send"}
          </button>
        ) : (
          written && (
            <a className="adm-btn" data-primary={ready ? "" : undefined} href={gmail} target="_blank" rel="noreferrer">
              Open in Gmail
            </a>
          )
        )}
      </div>
      {status}
      <p className="adm-compose-hint">
        {sender ? (
          <>
            Sent from {sender}.{reply && " Their message is quoted under yours."}
          </>
        ) : (
          <>
            To send from here, add <code>GMAIL_USER</code> and <code>GMAIL_APP_PASSWORD</code> on the server. Until then,
            Open in Gmail carries your text over, with the signature as plain text.
          </>
        )}
      </p>
    </form>
  );
}
