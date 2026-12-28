// /admin/projects — goes straight to the desk of what you are working on: the
// project the timer is on, else the one worked on last. With no project yet, the
// form to create the first one.

import { redirect } from "next/navigation";
import { activeTimers } from "@/lib/work-data";
import AdminShell from "../shell";
import { Panel } from "../ui";
import { barData, TopBar } from "./bar";
import { NewProject } from "./controls";
import { ready } from "./ready";
import { Hall } from "./theme";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const { db, notice } = await ready();
  if (!db) return notice;

  // The one started last is what you are working on.
  const timer = (await activeTimers(db)).at(-1);
  if (timer) redirect(`/admin/projects/${timer.project_slug}`);
  // Active ones first, then whichever had time or a change most recently.
  const [last] = await db<{ slug: string }[]>`
    select p.slug from work_projects p
    order by (p.status = 'active') desc,
             greatest(p.updated_at, (select max(e.started_at) from work_entries e where e.project_id = p.id)) desc
    limit 1`;
  if (last) redirect(`/admin/projects/${last.slug}`);

  const bar = await barData(db);
  return (
    <AdminShell active="projects">
      <Hall>
        <main className="adm-page wk-page">
          <TopBar data={bar} current="new" />
          <h1 className="adm-sr">Projects</h1>
          <Panel title="Your first project">
            <NewProject portfolio={bar.portfolio} />
          </Panel>
        </main>
      </Hall>
    </AdminShell>
  );
}
