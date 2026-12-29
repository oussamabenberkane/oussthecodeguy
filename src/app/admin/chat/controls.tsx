"use client";

// Flag a chat reply as wrong, with a note on what it should have said.

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { send } from "../client";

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
              maxLength={400}
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoFocus
            />
          </label>
          <div className="adm-flag-actions">
            <button type="submit" className="adm-btn" data-primary="" disabled={busy}>
              {busy ? "Saving…" : "Save flag"}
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
