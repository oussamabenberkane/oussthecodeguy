// /api/admin/work/tasks
// POST {project, tasks: [{title, minutes?}]} · PATCH {id, …fields, next?} · DELETE ?id=
// Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { asUuid } from "@/lib/request";
import { asDay } from "@/lib/work";

export const runtime = "nodejs";

const bad = (error: string, status = 400) => Response.json({ error }, { status });
const isMinutes = (v: unknown): v is number => Number.isInteger(v) && Number(v) > 0 && Number(v) <= 60_000;

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  const project = asUuid(body?.project);
  const tasks = (Array.isArray(body?.tasks) ? body.tasks : [])
    .slice(0, 60)
    .map((t: Record<string, unknown>) => ({
      title: text(t?.title, 200),
      estimate_minutes: isMinutes(t?.minutes) ? t.minutes : null,
    }))
    .filter((t: { title: string | null }) => t.title);
  if (!project) return bad("Unknown project.");
  if (!tasks.length) return bad("Write what needs doing.");
  // New tasks go to the end of the list, in the order they were sent.
  const rows = await g.db`
    insert into work_tasks (project_id, title, estimate_minutes, pinned_at, position)
    select p.id, t.title, t.estimate_minutes, case when ${body?.pinned === true} then now() end,
           coalesce((select max(position) from work_tasks where project_id = p.id), 0) + t.n
    from work_projects p,
         jsonb_to_recordset(${JSON.stringify(tasks.map((t: object, n: number) => ({ ...t, n: n + 1 })))}::text::jsonb)
           as t(title text, estimate_minutes int, n int)
    where p.id = ${project} order by t.n returning id`;
  return rows.length ? Response.json({ added: rows.length }) : bad("Unknown project.", 404);
}

export async function PATCH(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = (await readBody(req)) ?? {};
  const id = asUuid(body.id);
  if (!id) return bad("Unknown task.");

  const patch: Record<string, string | number | Date | null> = {};
  if ("title" in body) {
    const title = text(body.title, 200);
    if (!title) return bad("A task needs a title.");
    patch.title = title;
  }
  if ("pinned" in body) patch.pinned_at = body.pinned === true ? new Date() : null;
  if ("minutes" in body) {
    if (body.minutes !== null && !isMinutes(body.minutes)) return bad("Write the estimate as 2h, 1h30 or 45m.");
    patch.estimate_minutes = body.minutes as number | null;
  }
  if ("due_on" in body) {
    patch.due_on = asDay(body.due_on);
    if (body.due_on && !patch.due_on) return bad("That date isn't valid.");
  }
  if ("done" in body) patch.done_at = body.done === true ? new Date() : null;
  if ("milestone" in body) {
    const milestone = asUuid(body.milestone);
    if (body.milestone && !milestone) return bad("Unknown milestone.");
    if (milestone) {
      const [same] = await g.db`
        select 1 from work_milestones m join work_tasks t on t.project_id = m.project_id
        where m.id = ${milestone} and t.id = ${id}`;
      if (!same) return bad("Unknown milestone.");
    }
    patch.milestone_id = milestone;
  }
  if (Object.keys(patch).length) await g.db`update work_tasks set ${g.db(patch)} where id = ${id}`;
  if (body.next === true) {
    await g.db`
      update work_tasks t set position = coalesce(
        (select min(position) from work_tasks o where o.project_id = t.project_id and o.done_at is null), 0) - 1
      where id = ${id}`;
  }
  return Response.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = asUuid(req.nextUrl.searchParams.get("id"));
  if (!id) return bad("Unknown task.");
  await g.db`delete from work_tasks where id = ${id}`;
  return Response.json({ ok: true });
}
