"use client";

// Interactive pieces of the Outreach page: add/update/remove applications and
// watched companies. Each one posts to /api/admin/* then refreshes the server
// page so the derived numbers (visits, last visit) stay truthful.

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import type { Lang } from "@/lib/i18n";
import { LINK_PAGES, LINK_TARGETS, applicationLink } from "@/lib/link-target";
import { send } from "../client";

export const STATUS_LABELS: Record<string, string> = {
  planned: "Not sent yet",
  sent: "Sent",
  replied: "Replied",
  interview: "Interview",
  offer: "Offer",
  closed: "Closed",
};

export function useRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return { pending, refresh: () => start(() => router.refresh()) };
}

const LANGUAGES: Record<Lang, string> = { en: "English", fr: "French", ar: "Arabic" };

/** Which page a link opens, and in which language. */
function TargetPicker({ value, change }: { value: string; change: (target: string) => void }) {
  const current = LINK_TARGETS.find((t) => t.target === value) ?? LINK_TARGETS[0];
  const pick = (lang: Lang, path: string) =>
    change(LINK_TARGETS.find((t) => t.lang === lang && t.path === path)!.target);
  return (
    <>
      <label>
        <span>Opens</span>
        <select
          className="adm-select"
          value={current.path}
          onChange={(e) => pick(current.lang, e.target.value)}
        >
          {LINK_PAGES.map((p) => (
            <option key={p.path} value={p.path}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Language</span>
        <select
          className="adm-select"
          value={current.lang}
          onChange={(e) => pick(e.target.value as Lang, current.path)}
        >
          {Object.entries(LANGUAGES).map(([lang, label]) => (
            <option key={lang} value={lang}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

export function NewApplication() {
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [target, setTarget] = useState("/");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { refresh } = useRefresh();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !company.trim()) return;
    setBusy(true);
    setError(null);
    const res = await send("/api/admin/campaigns", "POST", { company, role, target });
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
      <TargetPicker value={target} change={setTarget} />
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
  code,
  target,
  followUp,
  notes,
}: {
  id: string;
  status: string;
  code: string;
  target: string;
  followUp: string | null;
  notes: string | null;
}) {
  const [page, setPage] = useState(target);
  const [day, setDay] = useState(followUp ?? "");
  const link = applicationLink(page, code);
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

  const changePage = async (next: string) => {
    const prev = page;
    setPage(next);
    setError(null);
    const res = await send("/api/admin/campaigns", "PATCH", { id, target: next });
    if (res.ok) return refresh();
    setPage(prev);
    setError(res.error);
  };

  // A date typed by hand passes through years like 0002, so wait for a pause
  // and a real year. Picking one from the calendar saves the same way.
  const savingDay = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pickDay = (next: string) => {
    setDay(next);
    clearTimeout(savingDay.current);
    if (next && next < "2000") return;
    savingDay.current = setTimeout(() => void saveDay(next), 600);
  };
  const saveDay = async (next: string) => {
    if (next === (followUp ?? "")) return;
    setError(null);
    const res = await send("/api/admin/campaigns", "PATCH", { id, follow_up_on: next });
    if (res.ok) return refresh();
    setDay(followUp ?? "");
    setError(res.error);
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
        <span>Status</span>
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
      <label>
        <span>Follow up on</span>
        <input
          type="date"
          className="adm-select"
          value={day}
          onChange={(e) => pickDay(e.target.value)}
        />
      </label>
      <TargetPicker value={page} change={(next) => void changePage(next)} />
      <button type="button" className="adm-btn" onClick={copy}>
        {copied ? "Copied" : "Copy link"}
      </button>
      <RemoveButton url={`/api/admin/campaigns?id=${id}`} what="application" />
      <label className="adm-app-note">
        <span className="adm-sr">Notes</span>
        <input
          className="adm-input"
          value={note}
          placeholder="Notes: who you sent it to, what they said…"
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

/** Two-step delete: the first click asks, the second removes. `then` is the page to open afterwards. */
export function RemoveButton({ url, what, then }: { url: string; what: string; then?: string }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const { refresh } = useRefresh();
  const router = useRouter();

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
          if (!res.ok) return setAsking(false);
          if (then) router.push(then);
          else refresh();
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
