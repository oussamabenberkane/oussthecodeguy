"use client";

// A task for any project from any projects page (Q), without going there.

import { useRef, useState } from "react";
import { parseTask } from "@/lib/work";
import { send } from "../client";
import { Select } from "../fields";
import { useRefresh } from "../outreach/controls";
import { SheetHead } from "../phone";
import { useShortcuts } from "./keys";

const ID = "wk-quick";

export function QuickAdd({ projects, current }: { projects: { id: string; name: string }[]; current: string }) {
  const onPage = projects.some((p) => p.id === current) ? current : null;
  const [picked, setPicked] = useState<string | null>(null);
  const project = picked ?? onPage ?? projects[0]?.id ?? "";
  const [value, setValue] = useState("");
  const [today, setToday] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const { refresh } = useRefresh();

  useShortcuts((e) => {
    if (e.key.toLowerCase() !== "q" || e.shiftKey) return false;
    document.getElementById(ID)?.showPopover();
    return true;
  });
  if (!projects.length) return null;

  return (
    <>
      <button type="button" className="wk-tab-btn" popoverTarget={ID} title="Add a task to any project (Q)">
        + Task
      </button>
      <div
        id={ID}
        popover="auto"
        className="adm-sheet wk-pop adm-panel"
        onToggle={(e) => {
          if (e.target !== e.currentTarget || e.newState !== "open") return;
          setPicked(null);
          setAdded(null);
          field.current?.focus();
        }}
      >
        <SheetHead title="Add a task" target={ID} />
        <header>
          <h3>Add a task</h3>
        </header>
        <form
          className="wk-quick"
          onSubmit={async (e) => {
            e.preventDefault();
            const { title, estimate } = parseTask(value);
            if (!title || busy) return;
            setBusy(true);
            const res = await send("/api/admin/work/tasks", "POST", {
              project,
              tasks: [{ title, minutes: estimate }],
              pinned: today,
            });
            setBusy(false);
            setError(res.ok ? null : res.error);
            if (!res.ok) return;
            setValue("");
            setAdded(`Added to ${projects.find((p) => p.id === project)?.name}.`);
            field.current?.focus();
            refresh();
          }}
        >
          <label>
            <span>Project</span>
            <Select value={project} onChange={setPicked} options={projects.map((p) => ({ value: p.id, label: p.name }))} />
          </label>
          <label>
            <span>Task</span>
            <input
              ref={field}
              className="adm-input"
              value={value}
              maxLength={210}
              placeholder="Fix invite emails ~2h"
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
          <label className="wk-check">
            <input type="checkbox" checked={today} onChange={() => setToday(!today)} />
            <span>For today</span>
          </label>
          <button type="submit" className="adm-btn" data-primary="" disabled={busy || !value.trim()}>
            {busy ? "Adding…" : "Add task"}
          </button>
          <p className="adm-msg" role="status">
            {added}
          </p>
          {error && (
            <p className="adm-msg" role="alert" data-bad="">
              {error}
            </p>
          )}
        </form>
      </div>
    </>
  );
}
