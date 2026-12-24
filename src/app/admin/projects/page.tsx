// /admin/projects — goes straight to the desk of what you are working on: the
// project the timer is on, else the one worked on last. With no project yet, the
// form to create the first one.

import { redirect } from "next/navigation";
import { siteContent } from "@/lib/site-content";
import { activeTimer } from "@/lib/work-data";
import AdminShell from "../shell";
import { Panel } from "../ui";
import { NewProject } from "./controls";
import { ready, Tabs } from "./ready";
import { Hall } from "./theme";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const { db, notice } = await ready();
  if (!db) return notice;

  const timer = await activeTimer(db);
  if (timer) redirect(`/admin/projects/${timer.project_id}`);
  // Active ones first, then whichever had time or a change most recently.
  const [last] = await db<{ id: string }[]>`
    select p.id from work_projects p
    order by (p.status = 'active') desc,
             greatest(p.updated_at, (select max(e.started_at) from work_entries e where e.project_id = p.id)) desc
    limit 1`;
  if (last) redirect(`/admin/projects/${last.id}`);

  const content = await siteContent();
  return (
    <AdminShell active="projects">
      <Hall>
        <main className="adm-page wk-page">
          <header className="wk-top">
            <Tabs active="desk" />
          </header>
          <h1 className="adm-sr">Projects</h1>
          <Panel title="Your first project">
            <NewProject portfolio={content.projects.map(({ slug, title }) => ({ slug, title }))} />
          </Panel>
        </main>
      </Hall>
    </AdminShell>
  );
}
