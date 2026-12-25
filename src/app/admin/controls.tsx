"use client";

// The only interactive pieces of the dashboard: sign out, and inline visitor
// labels ("Acme recruiter") that persist to the visitors table.

import { useState } from "react";

export function LogoutButton() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="adm-btn"
      data-quiet=""
      data-tip="Sign out"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/admin/login", { method: "DELETE" }).catch(() => {});
        window.location.href = "/admin";
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" />
      </svg>
      <span className="adm-word">{busy ? "Signing out…" : "Sign out"}</span>
    </button>
  );
}

export function LabelEditor({
  visitorId,
  initial,
}: {
  visitorId: string;
  initial: string | null;
}) {
  const [label, setLabel] = useState(initial ?? "");
  const [saved, setSaved] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const next = label.trim();
    if (next === saved || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/label", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorId, label: next }),
      });
      if (res.ok) setSaved(next);
      else setLabel(saved);
    } catch {
      setLabel(saved);
    }
    setBusy(false);
  };

  return (
    <input
      className="adm-label"
      value={label}
      placeholder="Add a label"
      onChange={(e) => setLabel(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      data-dirty={label.trim() !== saved}
      aria-label="Visitor label"
      style={{ opacity: busy ? 0.5 : 1 }}
    />
  );
}
