"use client";

// Interactive pieces of the Outreach page: add/update/remove applications and
// watched companies. Each one posts to /api/admin/* then refreshes the server
// page so the derived numbers (visits, last visit) stay truthful.

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { send } from "../client";

export const STATUS_LABELS: Record<string, string> = {
  planned: "Not sent yet",
  sent: "Sent",
  replied: "Replied",
  interview: "Interview",
  offer: "Offer",
  closed: "Closed",
};

function useRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return { pending, refresh: () => start(() => router.refresh()) };
}

export function NewApplication() {
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { refresh } = useRefresh();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !company.trim()) return;
    setBusy(true);
    setError(null);
    const res = await send("/api/admin/campaigns", "POST", { company, role });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setCompany("");
    setRole("");
    refresh();
  };

  return (
    <form className="adm-inline-form" onSubmit={submit}>
      <label>
        <span>Company</span>
        <input
          className="adm-input"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="Acme"
          maxLength={80}
          required
        />
      </label>
      <label>
        <span>Role</span>
        <input
          className="adm-input"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="Backend engineer"
          maxLength={80}
        />
      </label>
      <button type="submit" className="adm-btn" data-primary="" disabled={busy || !company.trim()}>
        {busy ? "Creating…" : "Create link"}
      </button>
      {error && (
        <p className="adm-msg" role="alert" data-bad="">
          {error}
        </p>
      )}
    </form>
  );
}

export function ApplicationActions({
  id,
  status,
  link,
  notes,
}: {
  id: string;
  status: string;
  link: string;
  notes: string | null;
}) {
  const [current, setCurrent] = useState(status);
  const [note, setNote] = useState(notes ?? "");
  const [savedNote, setSavedNote] = useState(notes ?? "");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { pending, refresh } = useRefresh();

  const changeStatus = async (next: string) => {
    const prev = current;
    setCurrent(next);
    setError(null);
    const res = await send("/api/admin/campaigns", "PATCH", { id, status: next });
    if (!res.ok) {
      setCurrent(prev);
      return setError(res.error);
    }
    refresh();
  };

  const saveNote = async () => {
    const next = note.trim();
    if (next === savedNote) return;
    const res = await send("/api/admin/campaigns", "PATCH", { id, notes: next });
    if (res.ok) setSavedNote(next);
    else {
      setNote(savedNote);
      setError(res.error);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Couldn't copy. Select the link and copy it by hand.");
    }
  };

  return (
    <div className="adm-app-actions" aria-busy={pending}>
      <label>
        <span className="adm-sr">Status</span>
        <select
          className="adm-select"
          value={current}
          onChange={(e) => changeStatus(e.target.value)}
        >
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="adm-btn" onClick={copy}>
        {copied ? "Copied" : "Copy link"}
      </button>
      <RemoveButton url={`/api/admin/campaigns?id=${id}`} what="application" />
      <label className="adm-app-note">
        <span className="adm-sr">Notes</span>
        <input
          className="adm-input"
          value={note}
          placeholder="Notes: who you sent it to, follow-up date…"
          maxLength={400}
          onChange={(e) => setNote(e.target.value)}
          onBlur={saveNote}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
        />
      </label>
      {error && (
        <p className="adm-msg" role="alert" data-bad="">
          {error}
        </p>
      )}
    </div>
  );
}

/** Two-step delete: the first click asks, the second removes. */
export function RemoveButton({ url, what }: { url: string; what: string }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const { refresh } = useRefresh();

  if (!asking) {
    return (
      <button
        type="button"
        className="adm-btn"
        data-quiet=""
        onClick={() => setAsking(true)}
        aria-label={`Remove ${what}`}
      >
        Remove
      </button>
    );
  }
  return (
    <span className="adm-confirm">
      <button
        type="button"
        className="adm-btn"
        data-danger=""
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const res = await send(url, "DELETE");
          setBusy(false);
          if (res.ok) refresh();
          else setAsking(false);
        }}
      >
        {busy ? "Removing…" : `Remove ${what}`}
      </button>
      <button type="button" className="adm-btn" data-quiet="" onClick={() => setAsking(false)}>
        Keep
      </button>
    </span>
  );
}

export function NewWatch() {
  const [name, setName] = useState("");
  const [match, setMatch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { refresh } = useRefresh();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setError(null);
    const res = await send("/api/admin/watchlist", "POST", { name, match });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setName("");
    setMatch("");
    refresh();
  };

  return (
    <form className="adm-inline-form" onSubmit={submit}>
      <label>
        <span>Company</span>
        <input
          className="adm-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Stripe"
          maxLength={80}
          required
        />
      </label>
      <label>
        <span>Network keyword</span>
        <input
          className="adm-input"
          value={match}
          onChange={(e) => setMatch(e.target.value)}
          placeholder="Same as the company"
          maxLength={80}
        />
      </label>
      <button type="submit" className="adm-btn" data-primary="" disabled={busy || !name.trim()}>
        {busy ? "Adding…" : "Watch company"}
      </button>
      {error && (
        <p className="adm-msg" role="alert" data-bad="">
          {error}
        </p>
      )}
    </form>
  );
}
