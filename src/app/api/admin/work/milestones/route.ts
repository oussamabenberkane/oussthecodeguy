// /api/admin/work/milestones
// POST {project, title, due_on?} · PATCH {id, done} · DELETE ?id=   Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { asUuid } from "@/lib/request";
import { asDay } from "@/lib/work";

export const runtime = "nodejs";

const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  const project = asUuid(body?.project);
  const title = text(body?.title, 120);
  if (!project) return bad("Unknown project.");
  if (!title) return bad("Name the milestone.");
  const due = asDay(body?.due_on);
  if (body?.due_on && !due) return bad("That date isn't valid.");
  const [row] = await g.db`
    insert into work_milestones (project_id, title, due_on)
    select id, ${title}, ${due}::date from work_projects where id = ${project} returning id`;
  return row ? Response.json(row) : bad("Unknown project.", 404);
}

export async function PATCH(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  const id = asUuid(body?.id);
  if (!id || typeof body?.done !== "boolean") return bad("Unknown milestone.");
  await g.db`update work_milestones set done_at = ${body.done ? new Date() : null} where id = ${id}`;
  return Response.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = asUuid(req.nextUrl.searchParams.get("id"));
  if (!id) return bad("Unknown milestone.");
  await g.db`delete from work_milestones where id = ${id}`;
  return Response.json({ ok: true });
}
