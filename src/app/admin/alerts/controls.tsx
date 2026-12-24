"use client";

// Alert preferences, the test email, and "mark all as read".

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { send } from "../client";

type Settings = { campaign: boolean; watchlist: boolean; hot: boolean; message: boolean; work: boolean; email: boolean };

const ROWS: { key: keyof Settings; title: string; hint: string }[] = [
  { key: "campaign", title: "Application link opened", hint: "Someone opens one of your ?ref= links." },
  { key: "watchlist", title: "Watched company visits", hint: "A visitor from a company on your watchlist." },
  { key: "hot", title: "Highly engaged visitor", hint: "A visitor downloads your CV or clicks contact after enough activity." },
  { key: "message", title: "New message", hint: "Someone writes to you from the contact popup." },
  { key: "work", title: "Project reminders", hint: "Something is due today or tomorrow, or a timer has run for over 4 hours." },
  { key: "email", title: "Also send by email", hint: "Every alert above is emailed as well as shown here." },
];

export function AlertSettings({
  initial,
  emailReady,
}: {
  initial: Settings;
  emailReady: boolean;
}) {
  const [settings, setSettings] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const toggle = async (key: keyof Settings) => {
    const prev = settings;
    const next = { ...settings, [key]: !settings[key] };
    setSettings(next);
    setError(null);
    setSaved(false);
    const res = await send("/api/admin/alerts", "PUT", next);
    if (!res.ok) {
      setSettings(prev);
      return setError(res.error);
    }
    setSaved(true);
  };

  return (
    <div>
      <ul className="adm-switches">
        {ROWS.map((r) => (
          <li key={r.key}>
            <label>
              <input
                type="checkbox"
                checked={settings[r.key]}
                disabled={r.key === "email" && !emailReady}
                onChange={() => void toggle(r.key)}
              />
              <i aria-hidden="true" />
              <span>
                <strong>{r.title}</strong>
                <small>{r.hint}</small>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <p className="adm-msg" role="status" aria-live="polite" data-ok={saved || undefined} data-bad={error ? "" : undefined}>
        {error ?? (saved ? "Saved" : "")}
      </p>
    </div>
  );
}

/** Automatic deletion of old personal data. Turning it on asks first: it can't be undone. */
export function AutoDelete({
  initial,
  due,
  rules,
}: {
  initial: boolean;
  due: string;
  rules: string;
}) {
  const [on, setOn] = useState(initial);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const save = async (next: boolean) => {
    setBusy(true);
    setError(null);
    const res = await send("/api/admin/retention", "PUT", { on: next });
    setBusy(false);
    setAsking(false);
    if (!res.ok) return setError(res.error);
    setOn(next);
    router.refresh();
  };

  return (
    <div>
      <p className="adm-lede">
        {on ? `On. ${rules}` : `Off. Everything is kept until you delete it. When on: ${rules}`}
      </p>
      {asking && (
        <p className="adm-lede" role="alert">
          {due} This can&apos;t be undone.
        </p>
      )}
      <div className="adm-test">
        {on ? (
          <button type="button" className="adm-btn" disabled={busy} onClick={() => void save(false)}>
            {busy ? "Saving…" : "Turn off"}
          </button>
        ) : asking ? (
          <span className="adm-confirm">
            <button type="button" className="adm-btn" data-danger="" disabled={busy} onClick={() => void save(true)}>
              {busy ? "Saving…" : "Turn on and delete"}
            </button>
            <button type="button" className="adm-btn" data-quiet="" onClick={() => setAsking(false)}>
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" className="adm-btn" onClick={() => setAsking(true)}>
            Turn on automatic deletion
          </button>
        )}
        <p className="adm-msg" role="status" data-bad={error ? "" : undefined}>
          {error}
        </p>
      </div>
    </div>
  );
}

export function TestEmail() {
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="adm-test">
      <button
        type="button"
        className="adm-btn"
        disabled={state === "busy"}
        onClick={async () => {
          setState("busy");
          setError(null);
          const res = await send("/api/admin/alerts", "POST", { action: "test" });
          if (res.ok) setState("sent");
          else {
            setState("error");
            setError(res.error);
          }
        }}
      >
        {state === "busy" ? "Sending…" : "Send a test email"}
      </button>
      <p className="adm-msg" role="status" aria-live="polite" data-ok={state === "sent" || undefined} data-bad={state === "error" ? "" : undefined}>
        {state === "sent" ? "Sent. Check your inbox, and the spam folder if it's missing." : error}
      </p>
    </div>
  );
}

export function MarkAllRead({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [, start] = useTransition();
  return (
    <button
      type="button"
      className="adm-btn"
      disabled={disabled || busy}
      onClick={async () => {
        setBusy(true);
        await send("/api/admin/alerts", "POST", { action: "read" });
        setBusy(false);
        start(() => router.refresh());
      }}
    >
      {busy ? "Marking…" : "Mark all as read"}
    </button>
  );
}
