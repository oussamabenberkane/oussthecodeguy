// /admin/projects — what you are working on: the active projects with their next
// task and this week's hours, then the ones on hold or done.

import Link from "next/link";
import { siteContent } from "@/lib/site-content";
import { addDays, dayLabel, dueLabel, hours, KINDS } from "@/lib/work";
import { activeTimer, clipFile, projectSummaries, secondsPerDay, today, weekStart, type ProjectSummary } from "@/lib/work-data";
import { Pending } from "../pending";
import AdminShell from "../shell";
import { Empty, Panel, Section } from "../ui";
import { ClipForm } from "./clip";
import { NewProject } from "./controls";
import { HoursChart, ready, Tabs } from "./ready";
import { StartButton } from "./timer";
import { Hall } from "./theme";

export const dynamic = "force-dynamic";

const CHART_DAYS = 14;

function Row({ p, day, on }: { p: ProjectSummary; day: string; on: boolean }) {
  const late = !!p.due_on && p.due_on <= day;
  const goal = p.weekly_minutes ? p.weekly_minutes * 60 : null;
  return (
    <li className="wk-project" data-on={on || undefined}>
      <div className="wk-project-name">
        <h3>
          <Link href={`/admin/projects/${p.id}`}>
            {p.name}
            <Pending />
          </Link>
        </h3>
        <p>
          <span className="adm-pill">{KINDS[p.kind]}</span>
          {p.client && <span>{p.client}</span>}
          {p.due_on && p.status === "active" && (
            <span className="adm-pill" data-warn={late ? "" : undefined}>
              {dueLabel(p.due_on, day)}
            </span>
          )}
        </p>
      </div>
      <div className="wk-project-next">
        {p.next ? (
          <>
            <small>Next</small>
            <p>{p.next}</p>
          </>
        ) : (
          <small>{p.done ? "Every task is done" : "No tasks yet"}</small>
        )}
      </div>
      <div className="wk-project-time num">
        <strong>{hours(p.week)}</strong>
        <small>{goal ? `of ${hours(goal)} this week` : "this week"}</small>
        {goal && (
          <span className="wk-meter" aria-hidden="true">
            <i style={{ width: `${Math.min(100, (p.week / goal) * 100)}%` }} />
          </span>
        )}
      </div>
      {p.status === "active" && <StartButton project={p.id} task={p.next_id} on={on} />}
    </li>
  );
}

export default async function ProjectsPage() {
  const { db, notice } = await ready();
  if (!db) return notice;

  const day = today();
  const [all, timer, days, content, taken, clip] = await Promise.all([
    projectSummaries(db),
    activeTimer(db),
    secondsPerDay(db, { from: addDays(day, 1 - CHART_DAYS), to: day }),
    siteContent(),
    db<{ slug: string }[]>`select portfolio_slug as slug from work_projects where portfolio_slug is not null`,
    clipFile(db),
  ]);
  const used = new Set(taken.map((t) => t.slug));
  const portfolio = content.projects.filter((p) => !used.has(p.slug)).map(({ slug, title }) => ({ slug, title }));
  const active = all.filter((p) => p.status === "active");
  const week = all.reduce((n, p) => n + p.week, 0);
  const row = (p: ProjectSummary) => <Row key={p.id} p={p} day={day} on={timer?.project_id === p.id} />;

  return (
    <AdminShell active="projects">
      <Hall>
        <main className="adm-page">
          <header className="adm-head">
            <div>
              <h1>Projects</h1>
              <p>
                {week > 0
                  ? `${hours(week)} worked since ${weekStart(day) === day ? "this morning" : `Sunday ${dayLabel(weekStart(day))}`}.`
                  : "Pick what you’re working on, start the timer, and leave a note for next time."}
              </p>
            </div>
            <Tabs active="projects" />
          </header>

          {active.length > 0 ? (
            <ul className="wk-projects">{active.map(row)}</ul>
          ) : (
            <Empty>
              {all.length
                ? "Nothing is active. Open a project below and set it back to Active, or create a new one."
                : "No projects yet. Create one below, or add the ones you still work on from your portfolio."}
            </Empty>
          )}

          {days.some((d) => d.seconds > 0) && (
            <Section title="Last two weeks">
              <Panel title="Hours per day" note={<Link href="/admin/projects/time">Open the time sheet</Link>}>
                <HoursChart
                  days={days.map((d) => ({ ...d, label: dayLabel(d.day, day), text: hours(d.seconds) }))}
                />
              </Panel>
            </Section>
          )}

          <Section title="New project">
            <Panel title="Start something">
              <NewProject portfolio={portfolio} />
            </Panel>
          </Section>

          {(["paused", "done"] as const).map((status) => {
            const list = all.filter((p) => p.status === status);
            if (!list.length) return null;
            return (
              <Section key={status} title={status === "paused" ? "On hold" : "Done"}>
                <ul className="wk-projects">{list.map(row)}</ul>
              </Section>
            );
          })}

          <Section title="Sound">
            <Panel title="When a session ends">
              <ClipForm file={clip} />
            </Panel>
          </Section>
        </main>
      </Hall>
    </AdminShell>
  );
}
