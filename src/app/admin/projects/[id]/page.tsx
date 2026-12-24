// /admin/projects/[id] — the focus desk: the timer and the current task first,
// then everything else about the project. GitHub is loaded on its own, so a slow
// answer never holds up the page. Reading the session cookie keeps this dynamic;
// it isn't forced, because that would switch off the short cache on GitHub calls.

import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { repoActivity } from "@/lib/github";
import { formatMoney, QUOTE_STATUSES, totals } from "@/lib/quote";
import { listQuotes } from "@/lib/quote-data";
import { asUuid } from "@/lib/request";
import { TZ } from "@/lib/timezone";
import { addDays, dayLabel, dueLabel, hours, KINDS, STATUSES } from "@/lib/work";
import {
  activeTimer,
  findProject,
  projectMilestones,
  projectTasks,
  secondsPerDay,
  sessions,
  today,
  weekStart,
} from "@/lib/work-data";
import AdminShell from "../../shell";
import { Empty, fmtWhen, Panel, Section } from "../../ui";
import { SessionList } from "../controls";
import { HoursChart, ready } from "../ready";
import { Desk, type TapePart } from "./desk";
import { Details, IssueToTask, Milestones, Notes, ProgressUpdate } from "./side";
import { Tasks } from "./tasks";
import { Hall } from "../theme";

const CHART_DAYS = 14;
const ASK_FOR_NOTE_MINUTES = 30;

async function GitHub({ project, repo }: { project: string; repo: string }) {
  const activity = await repoActivity(repo);
  if (!activity.ok) return <Empty>{activity.error}</Empty>;
  const { commits, issues } = activity;
  return (
    <div className="adm-grid" data-wide="">
      <div>
        <p className="adm-sub">Latest commits</p>
        {commits.length === 0 && <Empty>No commits yet.</Empty>}
        <ul className="wk-repo">
          {commits.map((c) => (
            <li key={c.sha}>
              <a href={c.url} target="_blank" rel="noreferrer">
                {c.message}
              </a>
              <small>
                {c.author}
                {c.at && `, ${fmtWhen(c.at)}`}
              </small>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="adm-sub">Open issues and pull requests</p>
        {issues.length === 0 && <Empty>None open.</Empty>}
        <ul className="wk-repo">
          {issues.map((i) => (
            <li key={i.number}>
              <a href={i.url} target="_blank" rel="noreferrer">
                {i.title}
              </a>
              <small>
                {i.pull ? "Pull request" : "Issue"} #{i.number}
              </small>
              {!i.pull && <IssueToTask project={project} title={`${i.title} (#${i.number})`.slice(0, 200)} />}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, notice } = await ready();
  if (!db) return notice;
  const id = asUuid((await params).id);
  const project = id && (await findProject(db, id));
  if (!project) notFound();

  const day = today();
  const week = weekStart(day);
  const from = addDays(day, 1 - CHART_DAYS);
  const [tasks, milestones, active, days, recent, todays, quotes, [sum], [note], [ended]] = await Promise.all([
    projectTasks(db, project.id),
    projectMilestones(db, project.id),
    activeTimer(db),
    secondsPerDay(db, { from, to: day, project: project.id }),
    sessions(db, { from: "2000-01-01", to: day, project: project.id }, 6),
    sessions(db, { from: day, to: day }),
    listQuotes(db, project.id),
    db<{ total: number; now: number }[]>`
      select coalesce((select sum(work_seconds(e)) from work_entries e
                        where e.project_id = ${project.id} and e.ended_at is not null), 0)::int as total,
             floor(extract(epoch from (now() at time zone ${TZ})::time) / 60)::int as now`,
    db<{ note: string; ended_at: Date }[]>`
      select note, ended_at from work_entries
      where project_id = ${project.id} and note is not null and ended_at is not null order by ended_at desc limit 1`,
    // Only the latest session is worth a note, and only while it is fresh.
    db<{ id: string; seconds: number; note: string | null; fresh: boolean }[]>`
      select e.id, work_seconds(e) as seconds, e.note,
             e.ended_at > now() - make_interval(mins => ${ASK_FOR_NOTE_MINUTES}) as fresh
      from work_entries e where e.project_id = ${project.id} and e.ended_at is not null order by e.ended_at desc limit 1`,
  ]);

  const here = active?.project_id === project.id ? active : null;
  const thisWeek = days.filter((d) => d.day >= week).reduce((n, d) => n + d.seconds, 0) + (here?.seconds ?? 0);
  const goal = project.weekly_minutes ? project.weekly_minutes * 60 : null;
  const progress: Record<string, [number, number]> = {};
  for (const t of tasks) {
    if (!t.milestone_id) continue;
    const [done, total] = progress[t.milestone_id] ?? [0, 0];
    progress[t.milestone_id] = [done + (t.done ? 1 : 0), total + 1];
  }

  const parts: TapePart[] = todays.reverse().map((s) => ({
    id: s.id,
    from: s.start_minute,
    to: s.end_minute,
    here: s.project_id === project.id,
    label: `${s.project}, ${s.from} to ${s.to}`,
  }));
  if (active) {
    parts.push({
      id: active.id,
      from: Math.max(0, sum.now - active.seconds / 60),
      to: sum.now,
      here: !!here,
      label: `${active.project}, on now`,
    });
  }
  const worked = (mine: boolean) =>
    todays.reduce((n, s) => n + (!mine || s.project_id === project.id ? s.seconds : 0), 0) +
    (active && (!mine || here) ? active.seconds : 0);

  return (
    <AdminShell active="projects">
      <Hall>
        <main className="adm-page">
          <header className="adm-head wk-head">
            <div>
              <Link className="adm-text-link" href="/admin/projects">
                All projects
              </Link>
              <h1>{project.name}</h1>
              {project.goal && <p>{project.goal}</p>}
              <p className="wk-pills">
                <span className="adm-pill">{KINDS[project.kind]}</span>
                {project.status !== "active" && <span className="adm-pill">{STATUSES[project.status]}</span>}
                {project.client && <span className="adm-pill">{project.client}</span>}
                {project.due_on && project.status !== "done" && (
                  <span className="adm-pill" data-warn={project.due_on <= day ? "" : undefined}>
                    {dueLabel(project.due_on, day)}
                  </span>
                )}
                {project.links.map((l) => (
                  <a key={l.href} className="adm-text-link" href={l.href} target="_blank" rel="noreferrer">
                    {l.label}
                  </a>
                ))}
                {project.repo && (
                  <a className="adm-text-link" href={`https://github.com/${project.repo}`} target="_blank" rel="noreferrer">
                    {project.repo}
                  </a>
                )}
              </p>
            </div>
          </header>

          <Desk
            project={project.id}
            active={active}
            tasks={tasks}
            last={note ? { note: note.note, when: fmtWhen(new Date(note.ended_at).toISOString()) } : null}
            justEnded={ended?.fresh && !ended.note ? { id: ended.id, seconds: ended.seconds } : null}
            tape={{ parts, now: sum.now, here: worked(true), all: worked(false) }}
          />

          <div className="wk-columns">
            <Panel title="Tasks" note={tasks.length ? `${tasks.filter((t) => t.done).length} of ${tasks.length} done` : undefined}>
              <Tasks
                project={project.id}
                tasks={tasks}
                milestones={milestones}
                today={day}
                working={here?.task_id ?? null}
              />
            </Panel>
            <div className="adm-stack">
              <Panel title="Notes">
                <Notes project={project.id} initial={project.notes ?? ""} />
              </Panel>
              <Panel title="Milestones">
                <Milestones project={project.id} milestones={milestones} progress={progress} today={day} />
              </Panel>
            </div>
          </div>

          <Section title="Time">
            <div className="adm-overview">
              <Panel title="Hours per day" note={<Link href={`/admin/projects/time?project=${project.id}`}>Open the time sheet</Link>}>
                <HoursChart days={days.map((d) => ({ ...d, label: dayLabel(d.day, day), text: hours(d.seconds) }))} />
              </Panel>
              <Panel title="So far">
                <dl className="adm-figures">
                  <div>
                    <dt>
                      This week
                      {goal && (
                        <>
                          <small>goal {hours(goal)}</small>
                          <span className="wk-meter" aria-hidden="true">
                            <i style={{ width: `${Math.min(100, (thisWeek / goal) * 100)}%` }} />
                          </span>
                        </>
                      )}
                    </dt>
                    <dd>{hours(thisWeek)}</dd>
                  </div>
                  <div>
                    <dt>In all</dt>
                    <dd>{hours(sum.total + (here?.seconds ?? 0))}</dd>
                  </div>
                </dl>
              </Panel>
            </div>
            {recent.length > 0 && (
              <div className="adm-gap">
                <Panel title="Latest sessions">
                  <SessionList sessions={recent} today={day} />
                </Panel>
              </div>
            )}
          </Section>

          {project.repo && (
            <Section title="GitHub">
              <Panel title={project.repo}>
                <Suspense fallback={<Empty>Asking GitHub…</Empty>}>
                  <GitHub project={project.id} repo={project.repo} />
                </Suspense>
              </Panel>
            </Section>
          )}

          <Section title="Share">
            <div className="adm-grid" data-wide="">
              <Panel title="Progress update" note="Written by AI from your log">
                <ProgressUpdate project={project.id} />
              </Panel>
              <Panel title="Devis" note={<Link href={`/admin/projects/quotes?project=${project.id}`}>New devis from these tasks</Link>}>
                {quotes.length === 0 ? (
                  <Empty>None for this project yet. A devis made from its tasks uses their estimates.</Empty>
                ) : (
                  <ul className="wk-repo">
                    {quotes.map((q) => (
                      <li key={q.id}>
                        <Link href={`/admin/projects/quotes/${q.id}`}>
                          {q.number}, {q.client_name}
                        </Link>
                        <small className="num">
                          {formatMoney(totals(q).gross, q.currency, "en")}, {QUOTE_STATUSES[q.status].toLowerCase()}
                        </small>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </Section>

          <Section title="Project details">
            <Panel title="Edit">
              <Details project={project} />
            </Panel>
          </Section>
        </main>
      </Hall>
    </AdminShell>
  );
}
