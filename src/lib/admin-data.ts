import "server-only";

// Queries shared by several admin pages.

import { database } from "./database";
import { projectSlug } from "./case-studies";
import { notOwner } from "./owner";
import { projects } from "./portfolio";
import type { ActiveTimer } from "./work";
import { activeTimers, dueItems, today } from "./work-data";

type Db = NonNullable<ReturnType<typeof database>>;

export interface Figures {
  visits: number;
  visitors: number;
  avgMs: number;
  timed: number;
  cv: number;
  contact: number;
  questions: number;
}

/**
 * The last `days` days next to the same length of time before them. `before` is
 * null when tracking doesn't go back far enough to compare fairly.
 */
export async function figures(
  db: Db,
  days: number,
  bots = false,
): Promise<{ now: Figures; before: Figures | null }> {
  const since = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  const mid = since(days);
  const start = since(days * 2);
  const human = (column: string) => (bots ? db`true` : db`not coalesce(${db(column)}, false)`);
  const [rows, [first]] = await Promise.all([
    db<(Figures & { current: boolean })[]>`
      with s as (
        select visitor_id, duration_ms, started_at >= ${mid} as current from sessions
        where started_at >= ${start} and ${human("is_bot")} and ${notOwner(db, "sessions.visitor_id")}
      ), e as (
        select e.type, e.created_at >= ${mid} as current
        from events e left join sessions b on b.id = e.session_id
        where e.created_at >= ${start} and e.type in ('cv_download','contact_click')
          and ${human("b.is_bot")} and ${notOwner(db, "e.visitor_id")}
      ), c as (
        select created_at >= ${mid} as current from chat_logs
        where created_at >= ${start} and status is distinct from 'error'
          and not owner and ${notOwner(db, "chat_logs.visitor_id")}
      )
      select p.current,
        (select count(*)::int from s where s.current = p.current) as visits,
        (select count(distinct visitor_id)::int from s where s.current = p.current) as visitors,
        (select coalesce(avg(duration_ms), 0)::float8 from s where s.current = p.current and duration_ms > 0) as "avgMs",
        (select count(*)::int from s where s.current = p.current and duration_ms > 0) as timed,
        (select count(*)::int from e where e.current = p.current and type = 'cv_download') as cv,
        (select count(*)::int from e where e.current = p.current and type = 'contact_click') as contact,
        (select count(*)::int from c where c.current = p.current) as questions
      from (values (true), (false)) p(current)`,
    db<{ at: Date | null }[]>`select min(started_at) as at from sessions`,
  ]);
  const comparable = !!first?.at && new Date(first.at).toISOString() <= start;
  return {
    now: rows.find((r) => r.current)!,
    before: comparable ? rows.find((r) => !r.current)! : null,
  };
}

/**
 * Numbers for the sidebar badges. Messages and project reminders have their own
 * pages, so they aren't counted twice.
 */
export async function openCounts(): Promise<{ alerts: number; messages: number; projects: number }> {
  const db = database();
  if (!db) return { alerts: 0, messages: 0, projects: 0 };
  const count = (rows: Promise<{ n: number }[]>) => rows.then(([r]) => r?.n ?? 0).catch(() => 0);
  const [alerts, messages, projects] = await Promise.all([
    count(db<{ n: number }[]>`select count(*)::int as n from alerts
      where read_at is null and kind not in ('message', 'work') and ${notOwner(db, "alerts.visitor_id")}`),
    count(db<{ n: number }[]>`select count(*)::int as n from contact_messages where done_at is null`),
    dueItems(db, today()).then((items) => items.length).catch(() => 0),
  ]);
  return { alerts, messages, projects };
}

/** The project timers that are on, for the sidebar. */
export async function runningTimers(): Promise<ActiveTimer[]> {
  const db = database();
  return db ? activeTimers(db).catch(() => []) : [];
}

const TITLES = new Map(projects.map((p) => [projectSlug(p.title), p.title]));
export const projectTitle = (slug: string) => TITLES.get(slug) ?? slug;

/** "page/work" → "Work"; the older paper view's "paper/works" → "Works (paper view)". */
export function sectionName(raw: string): string {
  const [view, name] = raw.includes("/") ? raw.split("/") : ["page", raw];
  const label = (name || view).replace(/^./, (c) => c.toUpperCase());
  return view === "page" ? label : `${label} (${view} view)`;
}

/** The site a visit came from; null when it was this site. */
export function referrerHost(referrer: string | null): string | null {
  if (!referrer) return "(direct)";
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    return host.includes("oussamabenberkane.com") ? null : host;
  } catch {
    return referrer.slice(0, 60);
  }
}
