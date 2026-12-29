"use client";

// The project's tasks: add, tick off, reorder, edit, and plan a batch with AI.

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { dueLabel, hours, parseMinutes, type Milestone, type Task } from "@/lib/work";
import { send } from "../../client";
import { DateField, Select } from "../../fields";
import { RemoveButton, useRefresh } from "../../outreach/controls";
import { More } from "../../phone";
import { Problem } from "../controls";
import { useShortcuts } from "../keys";
import { useTimer } from "../timer";

const URL = "/api/admin/work/tasks";

function EditTask({ task, milestones, close }: { task: Task; milestones: Milestone[]; close: () => void }) {
  const [title, setTitle] = useState(task.title);
  const [estimate, setEstimate] = useState(task.estimate_minutes ? hours(task.estimate_minutes * 60) : "");
  const [due, setDue] = useState(task.due_on ?? "");
  const [milestone, setMilestone] = useState(task.milestone_id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { refresh } = useRefresh();
  return (
    <form
      className="adm-inline-form wk-edit"
      onSubmit={async (e) => {
        e.preventDefault();
        const minutes = estimate.trim() ? parseMinutes(estimate) : null;
        if (estimate.trim() && !minutes) return setError("Write the estimate as 2h, 1h30 or 45m.");
        setBusy(true);
        const res = await send(URL, "PATCH", { id: task.id, title, minutes, due_on: due, milestone });
        setBusy(false);
        if (!res.ok) return setError(res.error);
        refresh();
        close();
      }}
    >
      <label className="wk-wide">
        <span>Task</span>
        <input autoFocus className="adm-input" value={title} maxLength={200} required onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label>
        <span>Estimate</span>
        <input className="adm-input" value={estimate} placeholder="2h" onChange={(e) => setEstimate(e.target.value)} />
      </label>
      <label>
        <span>Due</span>
        <DateField className="adm-input" placeholder="None" quick="ahead" value={due} onChange={setDue} />
      </label>
      {milestones.length > 0 && (
        <label>
          <span>Milestone</span>
          <Select
            value={milestone}
            onChange={setMilestone}
            options={[{ value: "", label: "None" }, ...milestones.map((m) => ({ value: m.id, label: m.title }))]}
          />
        </label>
      )}
      <button type="submit" className="adm-btn" data-primary="" disabled={busy}>
        {busy ? "Saving…" : "Save task"}
      </button>
      <button type="button" className="adm-btn" data-quiet="" onClick={close}>
        Cancel
      </button>
      <RemoveButton url={`${URL}?id=${task.id}`} what="task" />
      <Problem>{error}</Problem>
    </form>
  );
}

/** A small icon button; its words are read aloud and shown on hover. In a phone's "⋯" menu, `word` stands beside it. */
function Act({
  label,
  word,
  d,
  pressed,
  ...rest
}: {
  label: string;
  word?: string;
  d: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className="adm-btn wk-act" data-quiet="" aria-label={label} aria-pressed={pressed} title={label} {...rest}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d={d} />
      </svg>
      {word && <span className="adm-phone">{word}</span>}
    </button>
  );
}

function TaskRow({
  task,
  project,
  milestones,
  today,
  first,
  on,
}: {
  task: Task;
  project: string;
  milestones: Milestone[];
  today: string;
  first: boolean;
  on: boolean;
}) {
  const [done, setDone] = useState(task.done);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useRefresh();
  const { busy, start, error: timerError } = useTimer();
  const patch = async (body: Record<string, unknown>) => {
    const res = await send(URL, "PATCH", { id: task.id, ...body });
    setError(res.ok ? null : res.error);
    if (res.ok) refresh();
    return res.ok;
  };
  if (editing) {
    return (
      <li>
        <EditTask task={task} milestones={milestones} close={() => setEditing(false)} />
      </li>
    );
  }
  const estimate = task.estimate_minutes ? task.estimate_minutes * 60 : null;
  const over = estimate !== null && task.seconds > estimate;
  const milestone = milestones.find((m) => m.id === task.milestone_id);
  return (
    <li className="wk-task" data-done={done || undefined} data-on={on || undefined}>
      <label className="wk-check">
        <input
          type="checkbox"
          checked={done}
          onChange={async () => {
            setDone(!done);
            // The page's backdrop answers to a finished task.
            if (!done) window.dispatchEvent(new Event("work:done"));
            if (!(await patch({ done: !done }))) setDone(done);
          }}
        />
        <span className="adm-sr">{task.title} is done</span>
      </label>
      <div>
        <p><button type="button" className="wk-rename" onClick={() => setEditing(true)} title="Edit task">{task.title}</button></p>
        <small>
          {(estimate || task.seconds > 0) && (
            <span className="num" data-over={over || undefined}>
              {estimate
                ? task.seconds > 0
                  ? `${hours(task.seconds)} of ${hours(estimate)}`
                  : `${hours(estimate)} estimated`
                : `${hours(task.seconds)} so far`}
            </span>
          )}
          {task.due_on && !done && (
            <span data-over={task.due_on <= today || undefined}>{dueLabel(task.due_on, today)}</span>
          )}
          {milestone && <span>{milestone.title}</span>}
          {task.pinned && !done && <span>Today</span>}
          {on && <span className="wk-on-text">Timer on</span>}
        </small>
        <Problem>{error || timerError}</Problem>
      </div>
      <span className="wk-row-actions">
        {!done && !on && (
          <Act label={`Start the timer on ${task.title}`} disabled={busy} onClick={() => void start(project, task.id)} d="M5 3.5 13 8l-8 4.5z" />
        )}
        {!done && (
          <Act
            label={task.pinned ? `Take ${task.title} off today` : `Put ${task.title} on today`}
            pressed={task.pinned}
            onClick={() => void patch({ pinned: !task.pinned })}
            d="M8 1.8 9.9 5.8 14.2 6.3 11 9.3 11.9 13.6 8 11.4 4.1 13.6 5 9.3 1.8 6.3 6.1 5.8z"
          />
        )}
        <More label={`More for ${task.title}`} title={task.title}>
          {!done && !first && (
            <Act word="Do it next" label={`Do ${task.title} next`} onClick={() => void patch({ next: true })} d="M8 13V3.5M3.5 8 8 3.5 12.500 8" />
          )}
          <Act word="Edit" label={`Edit ${task.title}`} onClick={() => setEditing(true)} d="M3 13l.7-3L11 2.700 13.300 5 6 12.300zM9.500 4.200l2.300 2.300" />
        </More>
      </span>
    </li>
  );
}

type Suggestion = { title: string; estimate: string; keep: boolean };

function PlanWithAi({ project }: { project: string }) {
  const planner = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [brief, setBrief] = useState("");
  const [found, setFound] = useState<Suggestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const { refresh } = useRefresh();

  const suggest = async (input: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setMessage("");
    const res = await send("/api/admin/work/ai", "POST", {
      action: "tasks",
      project,
      brief: input.trim() || "Suggest the next 1–3 concrete outcomes needed for the project goal. If the goal is unclear or covered, return no tasks.",
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    const { tasks } = res.data as { tasks: { title: string; minutes: number | null }[] };
    setFound(tasks.map(({ title, minutes }) => ({ title, estimate: minutes ? hours(minutes * 60) : "", keep: true })));
    if (!tasks.length) setMessage("No new tasks suggested. Try a more specific brief.");
  };

  const focus = () => {
    document.getElementById("wk-tab-main")?.click();
    requestAnimationFrame(() => (field.current ?? planner.current?.querySelector("textarea:enabled"))?.focus());
  };
  useShortcuts((e) => {
    if (e.key.toLowerCase() !== "n" || e.shiftKey) return false;
    focus();
    return true;
  });

  const fromIssue = useEffectEvent((title: string) => {
    if (busy) return;
    if ((brief || found.length) && !confirm("Replace the current brief and suggestions?")) return;
    setFound([]);
    setBrief(title);
    document.getElementById("wk-tab-main")?.click();
    requestAnimationFrame(() => planner.current?.scrollIntoView({ block: "center" }));
    void suggest(title);
  });
  useEffect(() => {
    const issue = (event: Event) => fromIssue((event as CustomEvent<string>).detail);
    window.addEventListener("work:issue", issue);
    return () => window.removeEventListener("work:issue", issue);
  }, []);

  const chosen = found.filter((t) => t.keep);
  const update = (index: number, patch: Partial<Suggestion>) =>
    setFound(found.map((t, i) => i === index ? { ...t, ...patch } : t));

  const accept = async () => {
    if (!chosen.length || busy) return;
    const tasks = chosen.map((t) => ({ title: t.title.trim(), minutes: parseMinutes(t.estimate) }));
    if (tasks.some((t) => !t.title)) return setError("Give each selected task a title.");
    if (tasks.some((t, i) => chosen[i].estimate.trim() && (!t.minutes || t.minutes > 60000))) {
      return setError("Use an estimate like 45m or 2h, or leave it blank.");
    }
    setBusy(true);
    setError(null);
    const res = await send(URL, "POST", { project, tasks });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setFound([]);
    setBrief("");
    setMessage(tasks.length === 1 ? "Task saved." : `${tasks.length} tasks saved.`);
    requestAnimationFrame(() => planner.current?.scrollIntoView({ block: "nearest" }));
    refresh();
  };

  return (
    <form ref={planner} className="wk-planner" onSubmit={(e) => {
      e.preventDefault();
      if (!busy) void (found.length ? accept() : suggest(brief));
    }}>
      {!found.length ? (
        <div className="wk-prompt">
          <textarea
            ref={field}
            className="adm-input"
            aria-label="Optional brief for AI task suggestions"
            aria-keyshortcuts="N"
            rows={1}
            maxLength={8000}
            placeholder="Brief (optional)"
            value={brief}
            disabled={busy}
            onChange={(e) => { setBrief(e.target.value); setMessage(""); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button className="adm-btn" type="submit" disabled={busy}>{busy ? "Thinking…" : "Suggest with AI"}</button>
        </div>
      ) : (
        <>
          <ul className="wk-found">
            {found.map((t, i) => (
              <li key={i}>
                <label className="wk-check">
                  <input type="checkbox" checked={t.keep} disabled={busy} aria-label={`Include ${t.title}`}
                    onChange={() => update(i, { keep: !t.keep })} />
                </label>
                <textarea rows={2} className="adm-input" aria-label={`Suggestion ${i + 1}`} value={t.title}
                  maxLength={200} disabled={busy || !t.keep} onChange={(e) => update(i, { title: e.target.value })} />
                <input className="adm-input" aria-label={`Estimate for suggestion ${i + 1}`} placeholder="45m"
                  value={t.estimate} disabled={busy || !t.keep} onChange={(e) => update(i, { estimate: e.target.value })} />
              </li>
            ))}
          </ul>
          <div className="wk-row-actions">
            <button type="submit" className="adm-btn" data-primary="" disabled={busy || !chosen.length}>
              {busy ? "Saving…" : `Accept ${chosen.length}`}
            </button>
            <button type="button" className="adm-btn" disabled={busy} onClick={() => { setFound([]); setError(null); }}>
              Back to brief
            </button>
          </div>
        </>
      )}
      {message && <p className="adm-msg" role="status">{message}</p>}
      <Problem>{error}</Problem>
    </form>
  );
}

export function Tasks({
  project,
  tasks,
  milestones,
  today,
  working,
}: {
  project: string;
  tasks: Task[];
  milestones: Milestone[];
  today: string;
  /** The task the timer is on. */
  working: string | null;
}) {
  const open = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);
  const row = (t: Task, i: number) => (
    <TaskRow
      key={`${t.id}:${t.done}`}
      task={t}
      project={project}
      milestones={milestones}
      today={today}
      first={i === 0}
      on={t.id === working}
    />
  );
  return (
    <>
      <div className="wk-scroll">
        <PlanWithAi project={project} />
        {open.length > 0 ? (
          <ul className="wk-tasks">{open.map(row)}</ul>
        ) : (
          <p className="adm-empty">
            {done.length ? "Every task is done." : "No open tasks."}
          </p>
        )}
        {done.length > 0 && (
          <details className="wk-more">
            <summary>Done ({done.length})</summary>
            <ul className="wk-tasks">{done.map(row)}</ul>
          </details>
        )}
      </div>
    </>
  );
}
