// POST /api/admin/work/timer   the timers, one per project at most. Admin-cookie gated.
//   {action: "start", project, task?, focus?}   focus: minutes of a focus round.
//     Other projects' timers carry on; this project's own one is ended first.
//   {action: "stopAll"}
//   {action: "pause" | "resume" | "finish" | "discard", id}
//   {action: "task", id, task}                  what the running timer is about
//
// Every action names the session it means, so a second tab or a late click can't
// touch a newer one.

import type { NextRequest } from "next/server";
import { guard, readBody } from "@/lib/admin-api";
import { asUuid } from "@/lib/request";
import { ROUNDS } from "@/lib/work";

export const runtime = "nodejs";

const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const { db } = g;
  const body = (await readBody(req)) ?? {};
  const id = asUuid(body.id);
  const task = asUuid(body.task);

  // A paused session ended when it was paused, and a focus round at its target.
  const end = db`least(coalesce(paused_at, now()),
    started_at + make_interval(secs => paused_seconds + coalesce(target_seconds, 2000000000)))`;

  if (body.action === "start") {
    const project = asUuid(body.project);
    if (!project) return bad("Unknown project.");
    const round = ROUNDS.find((r) => r.work === body.focus);
    try {
      const row = await db.begin(async (tx) => {
        await tx`update work_entries set ended_at = ${end}, paused_at = null
          where ended_at is null and project_id = ${project}`;
        const [started] = await tx`
          insert into work_entries (project_id, task_id, target_seconds)
          select p.id, (select id from work_tasks where id = ${task} and project_id = p.id), ${round ? round.work * 60 : null}::int
          from work_projects p where p.id = ${project} returning id`;
        return started;
      });
      return row ? Response.json(row) : bad("Unknown project.", 404);
    } catch (err) {
      // Two tabs started one at the same moment.
      if ((err as { code?: string }).code === "23505") return bad("A timer was just started somewhere else.", 409);
      throw err;
    }
  }

  if (body.action === "stopAll") {
    await db`update work_entries set ended_at = ${end}, paused_at = null where ended_at is null`;
    return Response.json({ ok: true });
  }

  if (!id) return bad("Unknown timer.");
  const on = db`id = ${id} and ended_at is null`;
  switch (body.action) {
    case "pause":
      await db`update work_entries set paused_at = now() where ${on} and paused_at is null`;
      break;
    case "resume":
      await db`update work_entries set paused_at = null,
        paused_seconds = paused_seconds + round(extract(epoch from now() - paused_at))::int,
        pauses = pauses || jsonb_build_array(jsonb_build_array(
          extract(epoch from paused_at)::float8, extract(epoch from now())::float8))
        where ${on} and paused_at is not null`;
      break;
    case "finish":
      await db`update work_entries set ended_at = ${end}, paused_at = null where ${on}`;
      break;
    case "discard":
      await db`delete from work_entries where ${on}`;
      break;
    case "task":
      await db`update work_entries e set
        task_id = (select t.id from work_tasks t where t.id = ${task} and t.project_id = e.project_id) where ${on}`;
      break;
    default:
      return bad("Unknown action.");
  }
  return Response.json({ ok: true });
}
