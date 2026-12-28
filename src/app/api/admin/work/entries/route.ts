// /api/admin/work/entries   finished work sessions. Admin-cookie gated.
// POST {project, day, from, minutes, task?, note?}  add one by hand
// PATCH {id, note} or {id, day, from, minutes}      correct one
// DELETE ?id=

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { asUuid } from "@/lib/request";
import { TZ } from "@/lib/timezone";
import { asDay } from "@/lib/work";

export const runtime = "nodejs";

const bad = (error: string, status = 400) => Response.json({ error }, { status });

/** A day, a clock time and a length, or what is wrong with them. */
function readTimes(body: Record<string, unknown>): { at: string; minutes: number } | string {
  const day = asDay(body.day);
  if (!day) return "Pick a day.";
  if (typeof body.from !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.from)) return "Write the start time as 09:30.";
  const minutes = Number(body.minutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return "Write how long it took, up to 24h, such as 1h30.";
  return { at: `${day} ${body.from}`, minutes };
}

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = (await readBody(req)) ?? {};
  const project = asUuid(body.project);
  if (!project) return bad("Pick a project.");
  const times = readTimes(body);
  if (typeof times === "string") return bad(times);
  const start = g.db`(${times.at}::timestamp at time zone ${TZ})`;
  const [row] = await g.db`
    insert into work_entries (project_id, task_id, started_at, ended_at, note)
    select p.id, (select id from work_tasks where id = ${asUuid(body.task)} and project_id = p.id),
           ${start}, ${start} + make_interval(mins => ${times.minutes}), ${text(body.note, 1000)}
    from work_projects p
    where p.id = ${project} and ${start} + make_interval(mins => ${times.minutes}) <= now() + interval '1 minute'
    returning id`;
  return row ? Response.json(row) : bad("That session would end in the future.");
}

export async function PATCH(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = (await readBody(req)) ?? {};
  const id = asUuid(body.id);
  if (!id) return bad("Unknown session.");
  if ("note" in body) {
    await g.db`update work_entries set note = ${text(body.note, 1000)} where id = ${id}`;
  }
  if ("day" in body) {
    const times = readTimes(body);
    if (typeof times === "string") return bad(times);
    const start = g.db`(${times.at}::timestamp at time zone ${TZ})`;
    // The length is stated now, so earlier pauses and the round's limit no longer apply.
    const [row] = await g.db`
      update work_entries set started_at = ${start}, ended_at = ${start} + make_interval(mins => ${times.minutes}),
             paused_seconds = 0, pauses = '[]'::jsonb, target_seconds = null
      where id = ${id} and ended_at is not null
        and ${start} + make_interval(mins => ${times.minutes}) <= now() + interval '1 minute'
      returning id`;
    if (!row) return bad("That session would end in the future.");
  }
  return Response.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = asUuid(req.nextUrl.searchParams.get("id"));
  if (!id) return bad("Unknown session.");
  await g.db`delete from work_entries where id = ${id} and ended_at is not null`;
  return Response.json({ ok: true });
}
