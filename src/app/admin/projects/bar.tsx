// The one row at the top of every projects page: a tab for each project, then Time
// and Devis. The rest of the page changes under it; this row stays the same.

import Link from "next/link";
import { siteContent } from "@/lib/site-content";
import { STATUSES } from "@/lib/work";
import { activeTimers, dayGoal, projectSummaries, todayTasks, type Db } from "@/lib/work-data";
import { Pending } from "../pending";
import { QuickAdd } from "./quick-add";
import { Switcher } from "./switcher";
import { Today } from "./today";

/** Ask for it along with the page's own data. `all` and `active` are of use to the pages too. */
export async function barData(db: Db) {
  const [all, active, content, taken, tasks, goal] = await Promise.all([
    projectSummaries(db),
    activeTimers(db),
    siteContent(),
    db<{ slug: string }[]>`select portfolio_slug as slug from work_projects where portfolio_slug is not null`,
    todayTasks(db),
    dayGoal(db),
  ]);
  const used = new Set(taken.map((t) => t.slug));
  const portfolio = content.projects.filter((p) => !used.has(p.slug)).map(({ slug, title }) => ({ slug, title }));
  return { all, active, portfolio, tasks, goal };
}

const SECTIONS = [
  { id: "time", href: "/admin/projects/time", label: "Time" },
  { id: "quotes", href: "/admin/projects/quotes", label: "Devis" },
] as const;

export function TopBar({
  data: { all, active, portfolio, tasks, goal },
  current,
}: {
  data: Awaited<ReturnType<typeof barData>>;
  /** The id of the project on screen, or one of the sections. */
  current: string;
}) {
  // By name, so a project keeps its place and its number key.
  const shown = all
    .filter((p) => p.status === "active" || p.id === current)
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <header className="wk-top">
      <Switcher
        projects={shown.map(({ id, slug, name, next_id }) => ({ id, slug, name, next_id }))}
        others={all.filter((p) => !shown.includes(p)).map((p) => ({ id: p.id, slug: p.slug, name: p.name, status: STATUSES[p.status] }))}
        current={current}
        running={active.map((t) => t.project_id)}
        portfolio={portfolio}
      />
      <nav className="wk-sections" aria-label="All projects">
        <Today active={active} tasks={tasks} goal={goal} />
        <QuickAdd projects={all.filter((p) => p.status !== "done").map(({ id, name }) => ({ id, name }))} current={current} />
        {SECTIONS.map((s) => (
          <Link key={s.id} href={s.href} aria-current={s.id === current ? "page" : undefined}>
            {s.label}
            <Pending />
          </Link>
        ))}
      </nav>
    </header>
  );
}
