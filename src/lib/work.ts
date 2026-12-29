// Shared by the server and the browser: what a project, task and work session
// are, and how time is written and read. No database and no React here.

export type ProjectKind = "product" | "job" | "study" | "client";
export type ProjectStatus = "active" | "paused" | "done";

export const KINDS: Record<ProjectKind, string> = {
  product: "My product",
  job: "Job",
  study: "Study",
  client: "Client",
};
export const STATUSES: Record<ProjectStatus, string> = {
  active: "Active",
  paused: "On hold",
  done: "Done",
};

export interface ProjectLink {
  label: string;
  href: string;
}

export interface Project {
  id: string;
  slug: string;
  name: string;
  kind: ProjectKind;
  status: ProjectStatus;
  goal: string | null;
  client: string | null;
  repo: string | null;
  due_on: string | null;
  weekly_minutes: number | null;
  notes: string | null;
  links: ProjectLink[];
}

export interface Task {
  id: string;
  title: string;
  milestone_id: string | null;
  estimate_minutes: number | null;
  due_on: string | null;
  done: boolean;
  /** Seconds tracked on it so far. */
  seconds: number;
  /** On today's list. */
  pinned: boolean;
}

/** Keep task order intact. Surface the closest outstanding date, including overdue work. */
export function firstDeadline(project: Pick<Project, "due_on" | "status">, items: Pick<Task, "done" | "title" | "due_on">[]) {
  let first = project.status !== "done" && project.due_on ? { day: project.due_on, title: "Project" } : null;
  for (const item of items) {
    if (!item.done && item.due_on && (!first || item.due_on < first.day)) {
      first = { day: item.due_on, title: item.title };
    }
  }
  return first;
}

export interface Milestone {
  id: string;
  title: string;
  due_on: string | null;
  done: boolean;
}

/** A timer that is on now. `seconds` was right when the server sent it. */
export interface ActiveTimer {
  id: string;
  project_id: string;
  project: string;
  project_slug: string;
  task_id: string | null;
  task: string | null;
  seconds: number;
  paused: boolean;
  /** Length of the focus round, or null for a plain timer. */
  target: number | null;
}

export interface Session {
  id: string;
  project_id: string;
  project: string;
  task: string | null;
  /** Day and clock times in the admin's timezone. */
  day: string;
  from: string;
  to: string;
  /** Minutes since midnight, for drawing the day. */
  start_minute: number;
  end_minute: number;
  seconds: number;
  note: string | null;
}

/** A task on today's list, from any project. */
export interface TodayTask {
  id: string;
  title: string;
  project_id: string;
  project: string;
  project_slug: string;
  estimate_minutes: number | null;
  done: boolean;
  seconds: number;
}

/** When a session was on: epoch seconds, the time worked, and its pauses. */
export interface Span {
  start: number;
  end: number;
  seconds: number;
  pauses: [number, number][];
}

/** Real time at the desk: what sessions that ran side by side share is counted once. */
export function deskSeconds(spans: Span[]): number {
  const parts: [number, number][] = [];
  for (const { start, end, seconds, pauses } of spans) {
    let from = start;
    let left = seconds;
    // Never more than was worked, which also covers pauses made before they were kept.
    for (const [a, b] of [...pauses].sort((x, y) => x[0] - y[0]).concat([[end, end]])) {
      const take = Math.min(left, Math.max(0, Math.min(a, end) - from));
      if (take > 0) parts.push([from, from + take]);
      left -= take;
      from = Math.max(from, b);
    }
  }
  let total = 0;
  let reached = -Infinity;
  for (const [a, b] of parts.sort((x, y) => x[0] - y[0])) {
    total += Math.max(0, b - Math.max(a, reached));
    reached = Math.max(reached, b);
  }
  return Math.round(total);
}

/** Days in a row up to yesterday on which the daily goal was reached. */
export function streakBefore(perDay: Map<string, number>, today: string, goal: number): number {
  let days = 0;
  while (goal > 0 && (perDay.get(addDays(today, -days - 1)) ?? 0) >= goal) days++;
  return days;
}

/** Focus rounds: minutes of work, then minutes of break. */
export const ROUNDS = [
  { work: 25, rest: 5 },
  { work: 50, rest: 10 },
  { work: 90, rest: 15 },
] as const;

/** A plain timer that runs longer than this was probably forgotten. */
export const FORGOTTEN_SECONDS = 4 * 3600;

const two = (n: number) => String(n).padStart(2, "0");

/** 5048 → "1:24:08" */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

/** 5048 → "1h 24m". Under a minute is "<1m", and nothing at all is "0m". */
export function hours(seconds: number): string {
  if (seconds > 0 && seconds < 60) return "<1m";
  const m = Math.floor(Math.max(0, seconds) / 60);
  const h = Math.floor(m / 60);
  if (!h) return `${m}m`;
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
}

/** "2h", "1h30", "1.5h", "45m" or "45" → minutes; null when it isn't a length of time. */
export function parseMinutes(raw: string): number | null {
  const s = raw.trim().toLowerCase().replace(",", ".");
  const match =
    /^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+)\s*(?:m|min|mins)?)?$/.exec(s);
  if (!match || (!match[1] && !match[2])) return null;
  const minutes = Math.round(Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0));
  return minutes > 0 && minutes <= 60_000 ? minutes : null;
}

/** "9", "930", "9:30" or "9h30" → "09:30"; null when it isn't a time of day. */
export function parseClock(raw: string): string | null {
  const match = /^(\d{1,2})\s*(?:[:h.]?\s*(\d{2}))?\s*h?$/i.exec(raw.trim());
  if (!match) return null;
  const [h, m] = [Number(match[1]), Number(match[2] ?? 0)];
  return h < 24 && m < 60 ? `${two(h)}:${two(m)}` : null;
}

/** "Fix invite emails ~2h" → the title and its estimate. */
export function parseTask(raw: string): { title: string; estimate: number | null } {
  const text = raw.trim();
  const match = /^(.*\S)\s+~\s*(\S+)$/.exec(text);
  const estimate = match && parseMinutes(match[2]);
  return estimate ? { title: match[1], estimate } : { title: text, estimate: null };
}

/** "https://github.com/owner/name.git" or "owner/name" → "owner/name"; null for anything else. */
export function parseRepo(raw: string): string | null {
  const path = raw
    .trim()
    .replace(/^(?:https?:\/\/(?:www\.)?github\.com\/|git@github\.com:)/i, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");
  const [owner, name, ...rest] = path.split("/");
  // A pasted page inside the repo, such as …/issues, still names it.
  if (rest.length && !/github\.com/i.test(raw)) return null;
  const repo = name?.replace(/\.git$/i, "");
  if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(owner ?? "")) return null;
  if (!repo || !/^[\w.-]{1,100}$/.test(repo) || /^\.+$/.test(repo)) return null;
  return `${owner}/${repo}`;
}

/** The value as a real calendar day, "2026-12-24", or null. */
export function asDay(v: unknown): string | null {
  if (typeof v !== "string" || !/^2\d{3}-\d{2}-\d{2}$/.test(v)) return null;
  const date = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(+date) && date.toISOString().slice(0, 10) === v ? v : null;
}

export const addDays = (day: string, n: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** "2026-12-24" → "24 Dec", with the year when it isn't this one. */
export function dayLabel(day: string, today = day): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}

/** A deadline in words: "Due today", "2 days late", "Due 12 Jan". */
export function dueLabel(day: string, today: string): string {
  const left = daysBetween(today, day);
  if (left === 0) return "Due today";
  if (left === 1) return "Due tomorrow";
  if (left < 0) return left === -1 ? "1 day late" : `${-left} days late`;
  return left < 7 ? `Due in ${left} days` : `Due ${dayLabel(day, today)}`;
}
