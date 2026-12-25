"use client";

// Forms shared by the projects pages: a new project, and the list of sessions
// with its corrections.

import { useRouter } from "next/navigation";
import { useState } from "react";
import { dayLabel, hours, KINDS, parseMinutes, type ProjectKind, type Session } from "@/lib/work";
import { send } from "../client";
import { RemoveButton, useRefresh } from "../outreach/controls";

export function Problem({ children }: { children: string | null }) {
  return children ? (
    <p className="adm-msg" role="alert" data-bad="">
      {children}
    </p>
  ) : null;
}

export function NewProject({
  portfolio,
  onDone,
}: {
  portfolio: { slug: string; title: string }[];
  /** A new project is about to open. */
  onDone?: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ProjectKind>("product");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useRefresh();

  const add = async (what: string, body: Record<string, string>) => {
    if (busy) return;
    setBusy(what);
    setError(null);
    const res = await send("/api/admin/work/projects", "POST", body);
    setBusy(null);
    if (!res.ok) return setError(res.error);
    // One of your own is opened to fill in; portfolio ones are often added in a row.
    if (body.slug) refresh();
    else {
      setName("");
      onDone?.();
      router.push(`/admin/projects/${(res.data as { slug: string }).slug}`);
    }
  };

  return (
    <>
      <form
        className="adm-inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          void add("new", { name, kind });
        }}
      >
        <label>
          <span>Name</span>
          <input
            className="adm-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Voteer mobile app"
            maxLength={80}
            required
          />
        </label>
        <label>
          <span>Type</span>
          <select className="adm-select" value={kind} onChange={(e) => setKind(e.target.value as ProjectKind)}>
            {Object.entries(KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="adm-btn" data-primary="" disabled={!!busy || !name.trim()}>
          {busy === "new" ? "Creating…" : "Create project"}
        </button>
        <Problem>{error}</Problem>
      </form>
      {portfolio.length > 0 && (
        <div className="wk-offer">
          <p>Or add one from your portfolio:</p>
          <div>
            {portfolio.map((p) => (
              <button
                key={p.slug}
                type="button"
                className="adm-btn"
                disabled={!!busy}
                onClick={() => void add(p.slug, { slug: p.slug })}
              >
                {busy === p.slug ? "Adding…" : p.title}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function SessionForm({
  initial,
  projects,
  label,
  onSave,
  onCancel,
}: {
  initial: { day: string; from: string; length: string; note: string };
  /** Set to choose the project too. */
  projects?: { id: string; name: string }[];
  label: string;
  onSave: (body: Record<string, unknown>) => Promise<string | null>;
  onCancel?: () => void;
}) {
  const [value, setValue] = useState({ ...initial, project: projects?.[0]?.id ?? "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = (key: keyof typeof value) => ({
    value: value[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setValue({ ...value, [key]: e.target.value }),
  });

  return (
    <form
      className="adm-inline-form wk-session-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const minutes = parseMinutes(value.length);
        if (!minutes) return setError("Write the length as 1h30, 2h or 45m.");
        setBusy(true);
        setError(null);
        const { day, from, note, project } = value;
        const problem = await onSave({ day, from, minutes, note, ...(projects ? { project } : {}) });
        setBusy(false);
        setError(problem);
      }}
    >
      {projects && (
        <label>
          <span>Project</span>
          <select className="adm-select" {...field("project")}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        <span>Day</span>
        <input type="date" className="adm-input" required {...field("day")} />
      </label>
      <label>
        <span>Started at</span>
        <input type="time" className="adm-input" required {...field("from")} />
      </label>
      <label>
        <span>Length</span>
        <input className="adm-input" placeholder="1h30" required {...field("length")} />
      </label>
      <label className="wk-wide">
        <span>What you did</span>
        <input className="adm-input" maxLength={1000} {...field("note")} />
      </label>
      <button type="submit" className="adm-btn" data-primary="" disabled={busy}>
        {busy ? "Saving…" : label}
      </button>
      {onCancel && (
        <button type="button" className="adm-btn" data-quiet="" onClick={onCancel}>
          Cancel
        </button>
      )}
      <Problem>{error}</Problem>
    </form>
  );
}

export function AddSession({ projects, today }: { projects: { id: string; name: string }[]; today: string }) {
  const { refresh } = useRefresh();
  // A new key empties the form once a session is saved.
  const [added, setAdded] = useState(0);
  return (
    <SessionForm
      key={added}
      initial={{ day: today, from: "09:00", length: "", note: "" }}
      projects={projects}
      label="Add session"
      onSave={async (body) => {
        const res = await send("/api/admin/work/entries", "POST", body);
        if (!res.ok) return res.error;
        setAdded(added + 1);
        refresh();
        return null;
      }}
    />
  );
}

export function SessionList({ sessions, today, named }: { sessions: Session[]; today: string; named?: boolean }) {
  const [editing, setEditing] = useState<string | null>(null);
  const { refresh } = useRefresh();
  return (
    <ul className="wk-sessions">
      {sessions.map((s) => (
        <li key={s.id}>
          {editing === s.id ? (
            <SessionForm
              initial={{ day: s.day, from: s.from, length: hours(Math.max(60, s.seconds)), note: s.note ?? "" }}
              label="Save session"
              onCancel={() => setEditing(null)}
              onSave={async (body) => {
                const res = await send("/api/admin/work/entries", "PATCH", { id: s.id, ...body });
                if (!res.ok) return res.error;
                setEditing(null);
                refresh();
                return null;
              }}
            />
          ) : (
            <>
              <time className="num">
                {dayLabel(s.day, today)}
                <small>
                  {s.from} to {s.to}
                </small>
              </time>
              <div>
                <p>{[named && s.project, s.task].filter(Boolean).join(": ") || "No task chosen"}</p>
                {s.note && <small>{s.note}</small>}
              </div>
              <strong className="num">{hours(s.seconds)}</strong>
              <span className="wk-row-actions">
                <button type="button" className="adm-btn" data-quiet="" onClick={() => setEditing(s.id)}>
                  Edit
                </button>
                <RemoveButton url={`/api/admin/work/entries?id=${s.id}`} what="session" />
              </span>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
