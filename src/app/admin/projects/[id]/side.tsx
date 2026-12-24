"use client";

// Around the tasks: notes, milestones, issues to pick up, the progress update,
// and the project's own details.

import { useEffect, useRef, useState } from "react";
import {
  dueLabel,
  hours,
  KINDS,
  parseMinutes,
  STATUSES,
  type Milestone,
  type Project,
  type ProjectLink,
} from "@/lib/work";
import { send } from "../../client";
import { RemoveButton, useRefresh } from "../../outreach/controls";
import { Problem } from "../controls";

const PROJECTS = "/api/admin/work/projects";
const MILESTONES = "/api/admin/work/milestones";

/** Saves by itself a moment after you stop typing. */
export function Notes({ project, initial }: { project: string; initial: string }) {
  const [state, setState] = useState<"idle" | "waiting" | "saved" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const saved = useRef(initial);

  const save = async (notes: string) => {
    clearTimeout(timer.current);
    if (notes === saved.current) return setState((s) => (s === "waiting" ? "saved" : s));
    const res = await send(PROJECTS, "PATCH", { id: project, notes });
    if (res.ok) saved.current = notes;
    setState(res.ok ? "saved" : "failed");
  };

  // Switching project by keyboard or a link saves what is still waiting.
  const typed = useRef(initial);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (typed.current !== saved.current) void send(PROJECTS, "PATCH", { id: project, notes: typed.current });
    },
    [project],
  );

  // Closing the tab with something unsaved asks first.
  useEffect(() => {
    if (state !== "waiting" && state !== "failed") return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [state]);

  return (
    <>
      <label>
        <span className="adm-sr">Notes</span>
        <textarea
          className="adm-input wk-notes"
          rows={9}
          maxLength={50_000}
          defaultValue={initial}
          placeholder="Decisions, commands, things to remember"
          onChange={(e) => {
            const { value } = e.target;
            typed.current = value;
            setState("waiting");
            clearTimeout(timer.current);
            timer.current = setTimeout(() => void save(value), 900);
          }}
          onBlur={(e) => void save(e.target.value)}
        />
      </label>
      <p className="adm-msg" role="status" data-bad={state === "failed" ? "" : undefined}>
        {{ idle: "", waiting: "Saving…", saved: "Saved", failed: "Not saved. Check your connection, then edit again." }[state]}
      </p>
    </>
  );
}

export function Milestones({
  project,
  milestones,
  progress,
  today,
}: {
  project: string;
  milestones: Milestone[];
  /** Finished and total tasks of each milestone. */
  progress: Record<string, [number, number]>;
  today: string;
}) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useRefresh();
  return (
    <>
      <ul className="wk-milestones">
        {milestones.map((m) => {
          const [done, total] = progress[m.id] ?? [0, 0];
          return (
            <li key={m.id} data-done={m.done || undefined}>
              <label className="wk-check">
                <input
                  type="checkbox"
                  checked={m.done}
                  onChange={async () => {
                    const res = await send(MILESTONES, "PATCH", { id: m.id, done: !m.done });
                    setError(res.ok ? null : res.error);
                    refresh();
                  }}
                />
                <span>{m.title}</span>
              </label>
              <small className="num">
                {total > 0 && <span>{`${done} of ${total} tasks`}</span>}
                {m.due_on && !m.done && (
                  <span data-over={m.due_on <= today || undefined}>{dueLabel(m.due_on, today)}</span>
                )}
              </small>
              <RemoveButton url={`${MILESTONES}?id=${m.id}`} what="milestone" />
              {total > 0 && (
                <span className="wk-meter" aria-hidden="true">
                  <i style={{ width: `${(done / total) * 100}%` }} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <form
        className="wk-add"
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await send(MILESTONES, "POST", { project, title, due_on: due });
          setError(res.ok ? null : res.error);
          if (!res.ok) return;
          setTitle("");
          setDue("");
          refresh();
        }}
      >
        <label>
          <span className="adm-sr">New milestone</span>
          <input
            className="adm-input"
            value={title}
            maxLength={120}
            placeholder="Beta released"
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="wk-date">
          <span className="adm-sr">Milestone date</span>
          <input type="date" className="adm-input" value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <button type="submit" className="adm-btn" disabled={!title.trim()}>
          Add milestone
        </button>
        <Problem>{error}</Problem>
      </form>
    </>
  );
}

export function IssueToTask({ project, title }: { project: string; title: string }) {
  const [state, setState] = useState<"idle" | "busy" | "added" | "failed">("idle");
  const { refresh } = useRefresh();
  return (
    <button
      type="button"
      className="adm-btn"
      data-quiet=""
      disabled={state === "busy" || state === "added"}
      onClick={async () => {
        setState("busy");
        const res = await send("/api/admin/work/tasks", "POST", { project, tasks: [{ title }] });
        setState(res.ok ? "added" : "failed");
        if (res.ok) refresh();
      }}
    >
      {{ idle: "Add as task", busy: "Adding…", added: "Added", failed: "Try again" }[state]}
    </button>
  );
}

const PERIODS = [
  { days: 1, label: "Today" },
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
];

export function ProgressUpdate({ project }: { project: string }) {
  const [days, setDays] = useState(7);
  const [lang, setLang] = useState("fr");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <form
        className="adm-inline-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const res = await send("/api/admin/work/ai", "POST", { action: "update", project, days, lang });
          setBusy(false);
          if (res.ok) setText((res.data as { text: string }).text);
          else setError(res.error);
        }}
      >
        <label>
          <span>Period</span>
          <select className="adm-select" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {PERIODS.map((p) => (
              <option key={p.days} value={p.days}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Language</span>
          <select className="adm-select" value={lang} onChange={(e) => setLang(e.target.value)}>
            <option value="fr">French</option>
            <option value="en">English</option>
          </select>
        </label>
        <button type="submit" className="adm-btn" disabled={busy}>
          {busy ? "Writing…" : text ? "Write it again" : "Write update"}
        </button>
        <Problem>{error}</Problem>
      </form>
      {text && (
        <div className="wk-stack">
          <label>
            <span>Check it before you send it</span>
            <textarea className="adm-input" rows={9} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <button
            type="button"
            className="adm-btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              } catch {
                setError("Couldn't copy. Select the text and copy it by hand.");
              }
            }}
          >
            {copied ? "Copied" : "Copy update"}
          </button>
        </div>
      )}
    </>
  );
}

export function Details({ project }: { project: Project }) {
  const [value, setValue] = useState({
    name: project.name,
    kind: project.kind as string,
    status: project.status as string,
    goal: project.goal ?? "",
    client: project.client ?? "",
    repo: project.repo ?? "",
    due_on: project.due_on ?? "",
    weekly: project.weekly_minutes ? hours(project.weekly_minutes * 60) : "",
  });
  const [links, setLinks] = useState<ProjectLink[]>(project.links);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const { refresh } = useRefresh();
  const field = (key: keyof typeof value) => ({
    className: key === "kind" || key === "status" ? "adm-select" : "adm-input",
    value: value[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setValue({ ...value, [key]: e.target.value });
      setMessage(null);
    },
  });
  const setLink = (i: number, next: Partial<ProjectLink>) => {
    setLinks(links.map((l, n) => (n === i ? { ...l, ...next } : l)));
    setMessage(null);
  };

  return (
    <form
      className="wk-details"
      onSubmit={async (e) => {
        e.preventDefault();
        const { weekly, ...rest } = value;
        const weekly_minutes = weekly.trim() ? parseMinutes(weekly) : null;
        if (weekly.trim() && !weekly_minutes) {
          return setMessage({ bad: true, text: "Write the weekly goal in hours, such as 10h." });
        }
        setBusy(true);
        const res = await send(PROJECTS, "PATCH", { id: project.id, ...rest, weekly_minutes, links });
        setBusy(false);
        setMessage(res.ok ? { bad: false, text: "Saved" } : { bad: true, text: res.error });
        if (res.ok) refresh();
      }}
    >
      <label>
        <span>Name</span>
        <input maxLength={80} required {...field("name")} />
      </label>
      <label>
        <span>Status</span>
        <select {...field("status")}>
          {Object.entries(STATUSES).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Type</span>
        <select {...field("kind")}>
          {Object.entries(KINDS).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Client, employer or school</span>
        <input maxLength={120} {...field("client")} />
      </label>
      <label>
        <span>Deadline</span>
        <input type="date" {...field("due_on")} />
      </label>
      <label>
        <span>Weekly goal</span>
        <input placeholder="10h" {...field("weekly")} />
      </label>
      <label>
        <span>GitHub repository</span>
        <input placeholder="owner/name" maxLength={200} {...field("repo")} />
      </label>
      <label className="wk-wide">
        <span>Goal</span>
        <textarea rows={2} maxLength={1000} placeholder="What finished looks like" {...field("goal")} />
      </label>
      <fieldset className="wk-wide">
        <legend>Links</legend>
        {links.map((l, i) => (
          <div key={i} className="wk-link-row">
            <input
              className="adm-input"
              aria-label={`Name of link ${i + 1}`}
              placeholder="Figma"
              maxLength={60}
              value={l.label}
              onChange={(e) => setLink(i, { label: e.target.value })}
            />
            <input
              className="adm-input"
              aria-label={`Address of link ${i + 1}`}
              placeholder="https://"
              maxLength={500}
              value={l.href}
              onChange={(e) => setLink(i, { href: e.target.value })}
            />
            <button type="button" className="adm-btn" data-quiet="" onClick={() => setLinks(links.filter((_, n) => n !== i))}>
              Remove
            </button>
          </div>
        ))}
        {links.length < 20 && (
          <button type="button" className="adm-btn" onClick={() => setLinks([...links, { label: "", href: "" }])}>
            Add a link
          </button>
        )}
      </fieldset>
      <div className="wk-wide wk-details-foot">
        <button type="submit" className="adm-btn" data-primary="" disabled={busy}>
          {busy ? "Saving…" : "Save details"}
        </button>
        <RemoveButton url={`${PROJECTS}?id=${project.id}`} what="project, its tasks and its hours" then="/admin/projects" />
      </div>
      {message && (
        <p className="adm-msg wk-wide" role="status" data-bad={message.bad ? "" : undefined} data-ok={message.bad ? undefined : ""}>
          {message.text}
        </p>
      )}
    </form>
  );
}
