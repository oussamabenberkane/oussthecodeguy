"use client";

// Flag a chat reply as wrong, with a note on what it should have said, and correct
// what Ask Ouss made of that note.

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MAX_NOTE, NOTE_KINDS, type NoteKind } from "@/lib/chat-notes";
import { send } from "../client";
import { Select } from "../fields";

export function FlagControl({
  chatId,
  flagged,
  note,
}: {
  chatId: number;
  flagged: boolean;
  note: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const [, start] = useTransition();

  const save = async (next: boolean) => {
    setBusy(true);
    setError(null);
    const res = await send(
      "/api/admin/chat-flag",
      "POST",
      next ? { chatId, flagged: true, note: text } : { chatId, flagged: false },
    );
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setOpen(false);
    start(() => router.refresh());
  };

  return (
    <div className="adm-flag">
      {flagged && !open && (
        <p className="adm-flag-note">
          <strong>Marked as wrong.</strong> {note || "No note added."}
        </p>
      )}
      {open ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save(true);
          }}
        >
          <label>
            <span>What should it have said? Ask Ouss learns from this, so visitors may hear it.</span>
            <textarea
              className="adm-input"
              rows={3}
              maxLength={MAX_NOTE}
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoFocus
            />
          </label>
          <div className="adm-flag-actions">
            <button type="submit" className="adm-btn" data-primary="" disabled={busy}>
              {busy ? "Saving and preparing…" : "Save flag"}
            </button>
            <button type="button" className="adm-btn" data-quiet="" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="adm-flag-actions">
          <button type="button" className="adm-btn" onClick={() => setOpen(true)}>
            {flagged ? "Edit note" : "Mark reply as wrong"}
          </button>
          {flagged && (
            <button
              type="button"
              className="adm-btn"
              data-quiet=""
              disabled={busy}
              onClick={() => void save(false)}
            >
              Clear flag
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="adm-msg" role="alert" data-bad="">
          {error}
        </p>
      )}
    </div>
  );
}

export interface Learned {
  id: number;
  note: string;
  words: string[];
  kind: NoteKind;
}

/** What was learned from a flag: the note as visitors' questions get it, and what finds it. */
export function NoteControl({ learned, removable = false }: { learned: Learned; removable?: boolean }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(learned.note);
  const [words, setWords] = useState(learned.words.join(", "));
  const [kind, setKind] = useState<string>(learned.kind);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const [, start] = useTransition();

  const run = async (method: "POST" | "DELETE", body: object) => {
    setBusy(true);
    setError(null);
    const res = await send("/api/admin/chat-note", method, { id: learned.id, ...body });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setOpen(false);
    start(() => router.refresh());
  };

  // Start from what is stored now: saving the flag again may have changed it.
  const edit = () => {
    setNote(learned.note);
    setWords(learned.words.join(", "));
    setKind(learned.kind);
    setError(null);
    setOpen(true);
  };

  return (
    <div className="adm-flag adm-learned">
      {open ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run("POST", { note, words: words.split(/[,،\n]/), kind });
          }}
        >
          <label>
            <span>What Ask Ouss learned</span>
            <textarea
              className="adm-input"
              rows={3}
              maxLength={MAX_NOTE}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              autoFocus
            />
          </label>
          <label>
            <span>Search words, separated by commas</span>
            <textarea className="adm-input" rows={4} dir="auto" value={words} onChange={(e) => setWords(e.target.value)} />
          </label>
          <Select options={NOTE_KINDS} value={kind} onChange={setKind} aria-label="How this note is used" />
          <div className="adm-flag-actions">
            <button type="submit" className="adm-btn" data-primary="" disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
            <button type="button" className="adm-btn" data-quiet="" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <p>
            <strong>Learned.</strong> {learned.note}{" "}
            <span className="adm-pill" data-warn={learned.kind === "rule" ? "" : undefined}>
              {NOTE_KINDS.find((k) => k.value === learned.kind)?.label}
            </span>
          </p>
          {learned.kind === "answer" && <p dir="auto">{learned.words.join(", ")}</p>}
          <div className="adm-flag-actions">
            <button type="button" className="adm-btn" onClick={edit}>
              Edit what it learned
            </button>
            {removable && (
              <button type="button" className="adm-btn" data-quiet="" disabled={busy} onClick={() => void run("DELETE", {})}>
                Delete note
              </button>
            )}
          </div>
        </>
      )}
      {error && (
        <p className="adm-msg" role="alert" data-bad="">
          {error}
        </p>
      )}
    </div>
  );
}
