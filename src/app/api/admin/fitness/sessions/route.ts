// /api/admin/fitness/sessions
// POST   {action: "tick", day, weekday, item, on}      one exercise done, or not after all → {record}
//        {action: "finish", day, weekday, feel, note}  the whole session
//        {action: "drills", drills: [id], seconds, weekday?}  a guided drill session
// DELETE ?id=
// Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { cleanItem, findDrill, loggable, oneRepMax, SKILLS, type Item } from "@/lib/fitness";
import { fitnessSettings, fitnessWeek, type Db } from "@/lib/fitness-data";
import { asUuid } from "@/lib/request";
import { dayKey } from "@/lib/timezone";

export const runtime = "nodejs";

const bad = (error: string, status = 400) => Response.json({ error }, { status });

/** The session of that day of the programme, made the first time something is ticked. */
async function sessionFor(db: Db, day: string, weekday: number): Promise<string> {
  const plan = (await fitnessWeek(db, await fitnessSettings(db)))[weekday];
  const [row] = await db<{ id: string }[]>`
    insert into fit_sessions (day, weekday, kind, title) values (${day}, ${weekday}, ${plan.kind}, ${plan.title})
    on conflict (day, weekday) do update set day = excluded.day returning id`;
  return row.id;
}

const save = (db: Db, session: string, item: Item, kg: number | null) => db`
  insert into fit_sets (session_id, exercise, muscle, sets, reps, unit, weight_kg)
  values (${session}, ${item.name}, ${item.muscle}, ${item.sets}, ${item.reps}, ${item.unit}, ${kg})
  on conflict (session_id, exercise) do update
    set sets = excluded.sets, reps = excluded.reps, unit = excluded.unit, weight_kg = excluded.weight_kg`;

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const { db } = g;
  const body = (await readBody(req)) ?? {};
  const today = dayKey(new Date());
  const weekday = Number.isInteger(body.weekday) && Number(body.weekday) >= 0 && Number(body.weekday) <= 6 ? Number(body.weekday) : null;

  if (body.action === "drills") {
    const drills = (Array.isArray(body.drills) ? body.drills : []).slice(0, 14).flatMap((id) => (typeof id === "string" && findDrill(id)) || []);
    const seconds = Math.round(Number(body.seconds));
    if (!drills.length || !(seconds > 0 && seconds <= 6 * 3600)) return bad("Nothing to save yet.");
    const title = [...new Set(drills.map((d) => SKILLS[d.skill]))].slice(0, 2).join(" and ");
    let session: string;
    if (weekday === null) {
      const [row] = await db<{ id: string }[]>`
        insert into fit_sessions (day, kind, title, seconds, done_at) values (${today}, 'court', ${title}, ${seconds}, now()) returning id`;
      session = row.id;
    } else {
      session = await sessionFor(db, today, weekday);
      await db`update fit_sessions set seconds = coalesce(seconds, 0) + ${seconds} where id = ${session}`;
    }
    for (const d of drills) {
      await save(db, session, { name: d.name, sets: d.rounds, reps: d.work, unit: "sec", muscle: "court", weight: false, heavy: false }, null);
    }
    return Response.json({ id: session });
  }

  const day = loggable(body.day, today);
  if (!day) return bad("Pick a day in the last two weeks.");
  if (weekday === null) return bad("Unknown day of the programme.");

  if (body.action === "tick") {
    const item = cleanItem(body.item);
    if (!item) return bad("Check the sets and reps.");
    const given = (body.item as Record<string, unknown>).kg;
    const kg = given === null || given === undefined || given === "" ? null : Math.round(Number(given) * 10) / 10;
    if (kg !== null && !(kg > 0 && kg <= 999)) return bad("Check the weight.");
    const session = await sessionFor(db, day, weekday);
    if (body.on === false) {
      await db`delete from fit_sets where session_id = ${session} and exercise = ${item.name}`;
      // Nothing left and nothing said about it: as if it was never opened.
      await db`delete from fit_sessions s where id = ${session} and done_at is null
               and not exists (select 1 from fit_sets where session_id = s.id)`;
      return Response.json({ record: false });
    }
    const max = item.unit === "reps" ? oneRepMax(kg, item.reps) : null;
    const before = max === null ? [] : await db<{ kg: number; reps: number }[]>`
      select weight_kg::float8 as kg, reps from fit_sets
      where exercise = ${item.name} and unit = 'reps' and weight_kg is not null and session_id <> ${session}`;
    await save(db, session, item, kg);
    const best = Math.max(0, ...before.map((b) => oneRepMax(b.kg, b.reps) ?? 0));
    return Response.json({ record: max !== null && best > 0 && max > best + 0.01 });
  }

  if (body.action === "finish") {
    const feel = Number(body.feel);
    if (!Number.isInteger(feel) || feel < 1 || feel > 5) return bad("Say how it felt.");
    const session = await sessionFor(db, day, weekday);
    await db`update fit_sessions set feel = ${feel}, note = ${text(body.note, 500)}, done_at = coalesce(done_at, now()) where id = ${session}`;
    return Response.json({ id: session });
  }
  return bad("Unknown action.");
}

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = asUuid(req.nextUrl.searchParams.get("id"));
  const rows = id ? await g.db`delete from fit_sessions where id = ${id} returning id` : [];
  return rows.length ? Response.json({ ok: true }) : bad("Unknown session.", 404);
}
