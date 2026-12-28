"use client";

// The project's tasks: add, tick off, reorder, edit, and plan a batch with AI.

import { useRef, useState } from "react";
import { dueLabel, hours, parseMinutes, parseTask, type Milestone, type Task } from "@/lib/work";
import { send } from "../../client";
import { DateField, Select } from "../../fields";
import { RemoveButton, useRefresh } from "../../outreach/controls";
import { More, usePhone } from "../../phone";
import { Problem } from "../controls";
import { useShortcuts } from "../keys";
import { useTimer } from "../timer";

const URL = "/api/admin/work/tasks";

function AddTask({ project }: { project: string }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { refresh } = useRefresh();
  const field = useRef<HTMLInputElement>(null);
  const phone = usePhone();
  useShortcuts((e) => {
    if (e.key.toLowerCase() !== "n" || e.shiftKey) return false;
    field.current?.focus();
    return true;
  });
  return (
    <form
      className="wk-add"
      onSubmit={async (e) => {
        e.preventDefault();
        const { title, estimate } = parseTask(value);
        if (!title || busy) return;
        setBusy(true);
        const res = await send(URL, "POST", { project, tasks: [{ title, minutes: estimate }] });
        setBusy(false);
        setError(res.ok ? null : res.error);
        if (!res.ok) return;
        setValue("");
        refresh();
      }}
    >
      <label>
        <span className="adm-sr">New task</span>
        <input
          ref={field}
          className="adm-input"
          value={value}
          aria-keyshortcuts="N"
          onChange={(e) => setValue(e.target.value)}
          maxLength={210}
          placeholder={phone ? "Add a task ~2h" : "Add a task (N). ~2h estimates it"}
        />
      </label>
      <button type="submit" className="adm-btn" disabled={busy || !value.trim()}>
        {busy ? "Adding…" : "Add"}
      </button>
      <Problem>{error}</Problem>
    </form>
  );
}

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
        <input className="adm-input" value={title} maxLength={200} required onChange={(e) => setTitle(e.target.value)} />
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
  const { busy, start } = useTimer();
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
        <p>{task.title}</p>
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
        <Problem>{error}</Problem>
      </div>
      <span className="wk-row-actions">
        {!done && !on && (
          <Act label={`Start the timer on ${task.title}`} disabled={busy} onClick={() => void start(project, task.id)} d="M5 3.5 13 8l-8 4.5z" />
        )}
        <More label={`More for ${task.title}`} title={task.title}>
          {!done && (
            <Act
              word={task.pinned ? "Off today" : "For today"}
              label={task.pinned ? `Take ${task.title} off today` : `Put ${task.title} on today`}
              pressed={task.pinned}
              onClick={() => void patch({ pinned: !task.pinned })}
              d="M8 1.8 9.9 5.8 14.2 6.3 11 9.3 11.9 13.6 8 11.4 4.1 13.6 5 9.3 1.8 6.3 6.1 5.8z"
            />
          )}
          {!done && !first && (
            <Act word="Do it next" label={`Do ${task.title} next`} onClick={() => void patch({ next: true })} d="M8 13V3.5M3.5 8 8 3.5 12.500 8" />
          )}
          <Act word="Edit" label={`Edit ${task.title}`} onClick={() => setEditing(true)} d="M3 13l.7-3L11 2.700 13.300 5 6 12.300zM9.500 4.200l2.300 2.300" />
        </More>
      </span>
    </li>
  );
}

/** A brief goes in, tasks to choose from come out. Nothing is added before you say so. */
function PlanWithAi({ project }: { project: string }) {
  const [brief, setBrief] = useState("");
  const [found, setFound] = useState<{ title: string; minutes: number | null; keep: boolean }[]>([]);
  const [covered, setCovered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useRefresh();
  const chosen = found.filter((t) => t.keep);

  const call = async (url: string, body: unknown) => {
    setBusy(true);
    setError(null);
    setCovered(false);
    const res = await send(url, "POST", body);
    setBusy(false);
    if (!res.ok) setError(res.error);
    return res.ok ? res.data : null;
  };

  return (
    <details className="wk-more">
      <summary>Plan tasks from a brief with AI</summary>
      <form
        className="wk-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = (await call("/api/admin/work/ai", { action: "tasks", project, brief })) as {
            tasks: { title: string; minutes: number | null }[];
          } | null;
          if (!data) return;
          setFound(data.tasks.map((t) => ({ ...t, keep: true })));
          setCovered(data.tasks.length === 0);
        }}
      >
        <label>
          <span>What needs to be built or done</span>
          <textarea
            className="adm-input"
            rows={4}
            maxLength={8000}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            placeholder="Paste a message, a spec or rough notes"
          />
        </label>
        <button type="submit" className="adm-btn" disabled={busy || !brief.trim()}>
          {busy && !found.length ? "Planning…" : found.length ? "Plan again" : "Suggest tasks"}
        </button>
      </form>
      {found.length > 0 && (
        <div className="wk-stack">
          <ul className="wk-found">
            {found.map((t, i) => (
              <li key={i}>
                <label className="wk-check">
                  <input
                    type="checkbox"
                    checked={t.keep}
                    onChange={() => setFound(found.map((o, n) => (n === i ? { ...o, keep: !o.keep } : o)))}
                  />
                  <span>{t.title}</span>
                </label>
                {t.minutes && <small className="num">{hours(t.minutes * 60)}</small>}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="adm-btn"
            data-primary=""
            disabled={busy || !chosen.length}
            onClick={async () => {
              if (!(await call(URL, { project, tasks: chosen }))) return;
              setFound([]);
              setBrief("");
              refresh();
            }}
          >
            Add {chosen.length} {chosen.length === 1 ? "task" : "tasks"}
          </button>
        </div>
      )}
      {covered && (
        <p className="adm-msg" role="status">
          Your tasks already cover this.
        </p>
      )}
      <Problem>{error}</Problem>
    </details>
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
      <AddTask project={project} />
      <div className="wk-scroll">
        {open.length > 0 ? (
          <ul className="wk-tasks">{open.map(row)}</ul>
        ) : (
          <p className="adm-empty">
            {done.length ? "Every task is done." : "No tasks yet. Add the first thing to do above."}
          </p>
        )}
        <PlanWithAi project={project} />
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
