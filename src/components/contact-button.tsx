"use client";

// Opens the contact popup. What was typed is kept if it is closed.

import { type ReactNode, useId, useRef, useState } from "react";
import ContactForm from "@/components/contact-form";
import { dirOf, type Lang } from "@/lib/i18n";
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
  const [sent, setSent] = useState(false);
  const [round, setRound] = useState(0); // a new form after each message sent

  function open() {
    if (sent) {
      setSent(false);
      setRound(round + 1);
    }
    dialog.current?.showModal();
    dialog.current?.querySelector("textarea")?.focus();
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
            <h2 id={id + "title"}>{sent ? t.sent : t.title}</h2>
            <button type="button" aria-label={closeLabel} onClick={() => dialog.current?.close()}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </header>
          <ContactForm key={round} lang={lang} t={t} privacy={privacy} email={email} onSent={() => setSent(true)} />
        </div>
      </dialog>
    </>
  );
}
