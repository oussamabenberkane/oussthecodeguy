import "server-only";

// Reads for the projects workspace, shared by its pages, the admin home, the
// reminders and the AI helper. Days are counted in the admin's timezone.

import { database } from "./database";
import { asUuid } from "./request";
import { dayKey, TZ } from "./timezone";
import {
  addDays,
  type ActiveTimer,
  type Milestone,
  type Project,
  type ProjectKind,
  type ProjectStatus,
  type Session,
  type Task,
} from "./work";

export type Db = NonNullable<ReturnType<typeof database>>;

export const today = () => dayKey(new Date());

/** The first day of the week that holds `day`. Weeks start on Sunday, as in Algeria. */
export const weekStart = (day: string) => addDays(day, -new Date(`${day}T00:00:00Z`).getUTCDay());

/** Midnight at the start of `day` in the admin's timezone. */
const midnight = (db: Db, day: string) => db`(${day}::date::timestamp at time zone ${TZ})`;

/** Errors that mean the migration hasn't been run on this database yet. */
export const notMigrated = (err: unknown) =>
  ["42P01", "42703", "42883"].includes((err as { code?: string }).code ?? "");

export async function activeTimer(db: Db): Promise<ActiveTimer | null> {
  const [row] = await db<ActiveTimer[]>`
    select e.id, e.project_id, p.name as project, p.slug as project_slug, e.task_id, t.title as task,
           work_seconds(e) as seconds, e.paused_at is not null as paused, e.target_seconds as target
    from work_entries e join work_projects p on p.id = e.project_id
    left join work_tasks t on t.id = e.task_id
    where e.ended_at is null`;
  return row ?? null;
}

export interface ProjectSummary {
  id: string;
  slug: string;
  name: string;
  kind: ProjectKind;
  status: ProjectStatus;
  client: string | null;
  due_on: string | null;
  weekly_minutes: number | null;
  week: number;
  total: number;
  open: number;
  done: number;
  next_id: string | null;
  next: string | null;
}

/** Every project, the ones worked on last first. */
export async function projectSummaries(db: Db): Promise<ProjectSummary[]> {
  const week = weekStart(today());
  return db<ProjectSummary[]>`
    select p.id, p.slug, p.name, p.kind, p.status, p.client, p.due_on::text as due_on, p.weekly_minutes,
           coalesce(e.week, 0)::int as week, coalesce(e.total, 0)::int as total,
           coalesce(t.open, 0)::int as open, coalesce(t.done, 0)::int as done,
           n.id as next_id, n.title as next
    from work_projects p
    left join lateral (
      select sum(work_seconds(w)) as total, max(w.started_at) as last,
             sum(work_seconds(w)) filter (where w.started_at >= ${midnight(db, week)}) as week
      from work_entries w where w.project_id = p.id
    ) e on true
    left join lateral (
      select count(*) filter (where done_at is null) as open, count(*) filter (where done_at is not null) as done
      from work_tasks where project_id = p.id
    ) t on true
    left join lateral (
      select id, title from work_tasks where project_id = p.id and done_at is null
      order by position, created_at limit 1
    ) n on true
    order by greatest(e.last, p.created_at) desc`;
}

/** By the slug in its address, or by id. */
export async function findProject(db: Db, ref: string): Promise<Project | null> {
  const id = asUuid(ref);
  const [row] = await db<Project[]>`
    select id, slug, name, kind, status, goal, client, repo, due_on::text as due_on, weekly_minutes, notes, links
    from work_projects where ${id ? db`id = ${id}` : db`slug = ${ref}`}`;
  return row ?? null;
}

export async function projectTasks(db: Db, id: string): Promise<Task[]> {
  return db<Task[]>`
    select t.id, t.title, t.milestone_id, t.estimate_minutes, t.due_on::text as due_on, t.done_at is not null as done,
           coalesce((select sum(work_seconds(e)) from work_entries e where e.task_id = t.id), 0)::int as seconds
    from work_tasks t where t.project_id = ${id}
    order by t.done_at desc nulls first, t.position, t.created_at`;
}

export async function projectMilestones(db: Db, id: string): Promise<Milestone[]> {
  return db<Milestone[]>`
    select id, title, due_on::text as due_on, done_at is not null as done
    from work_milestones where project_id = ${id}
    order by done_at is not null, due_on nulls last, created_at`;
}

interface Range {
  from: string;
  to: string;
  project?: string | null;
}
const inRange = (db: Db, { from, to, project }: Range) => db`
  e.started_at >= ${midnight(db, from)} and e.started_at < ${midnight(db, addDays(to, 1))}
  and ${project ? db`e.project_id = ${project}` : db`true`}`;

/** Finished sessions that started between two days, both included, newest first. */
export async function sessions(db: Db, range: Range, limit = 500): Promise<Session[]> {
  const local = (column: string) => db`(${db(column)} at time zone ${TZ})`;
  const start = local("e.started_at");
  const end = local("e.ended_at");
  return db<Session[]>`
    select e.id, e.project_id, p.name as project, t.title as task, e.note, work_seconds(e) as seconds,
           to_char(${start}, 'YYYY-MM-DD') as day, to_char(${start}, 'HH24:MI') as from, to_char(${end}, 'HH24:MI') as to,
           floor(extract(epoch from ${start}::time) / 60)::int as start_minute,
           -- A session that runs past midnight is drawn to the end of its first day.
           case when ${end}::date > ${start}::date then 1440
                else ceil(extract(epoch from ${end}::time) / 60) end::int as end_minute
    from work_entries e join work_projects p on p.id = e.project_id
    left join work_tasks t on t.id = e.task_id
    where e.ended_at is not null and ${inRange(db, range)}
    order by e.started_at desc limit ${limit}`;
}

/** Seconds worked on each day of the range, days without any included. */
export async function secondsPerDay(db: Db, range: Range): Promise<{ day: string; seconds: number }[]> {
  const rows = await db<{ day: string; seconds: number }[]>`
    select to_char(e.started_at at time zone ${TZ}, 'YYYY-MM-DD') as day, sum(work_seconds(e))::int as seconds
    from work_entries e where e.ended_at is not null and ${inRange(db, range)} group by 1`;
  const found = new Map(rows.map((r) => [r.day, r.seconds]));
  const days = [];
  for (let day = range.from; day <= range.to; day = addDays(day, 1)) days.push({ day, seconds: found.get(day) ?? 0 });
  return days;
}

export async function secondsPerProject(db: Db, range: Range): Promise<{ id: string; name: string; seconds: number }[]> {
  return db<{ id: string; name: string; seconds: number }[]>`
    select p.id, p.name, sum(work_seconds(e))::int as seconds
    from work_entries e join work_projects p on p.id = e.project_id
    where e.ended_at is not null and ${inRange(db, range)}
    group by p.id order by 3 desc`;
}

/** Name of the file that plays when a session ends, or null while there is none. */
export async function clipFile(db: Db): Promise<string | null> {
  try {
    const [row] = await db<{ file: string }[]>`select file from work_sounds where name = 'session-end'`;
    return row?.file ?? null;
  } catch (err) {
    if (notMigrated(err)) return null;
    throw err;
  }
}

export interface DueItem {
  id: string;
  what: "project" | "milestone" | "task" | "quote";
  title: string;
  project: string | null;
  href: string;
  due: string;
}

/**
 * Everything unfinished on active projects that is due by `until`, and sent
 * quotes about to expire. Empty while the migration hasn't been run.
 */
export async function dueItems(db: Db, until: string): Promise<DueItem[]> {
  try {
    return await db<DueItem[]>`
      select id::text as id, 'project' as what, name as title, null as project, '/admin/projects/' || slug as href, due_on::text as due
        from work_projects where status = 'active' and due_on <= ${until}::date
      union all
      select m.id::text, 'milestone', m.title, p.name, '/admin/projects/' || p.slug, m.due_on::text
        from work_milestones m join work_projects p on p.id = m.project_id
        where p.status = 'active' and m.done_at is null and m.due_on <= ${until}::date
      union all
      select t.id::text, 'task', t.title, p.name, '/admin/projects/' || p.slug, t.due_on::text
        from work_tasks t join work_projects p on p.id = t.project_id
        where p.status = 'active' and t.done_at is null and t.due_on <= ${until}::date
      union all
      select id::text, 'quote', number || ' for ' || client_name, null, '/admin/projects/quotes/' || lower(number), valid_until::text
        from work_quotes where status = 'sent' and valid_until between ${today()}::date and ${until}::date
      order by due, title`;
  } catch (err) {
    if (notMigrated(err)) return [];
    throw err;
  }
}
