// PUT /api/admin/fitness/body
//   {day, kg}                 body weight; kg null takes that day's away
//   {reach_cm, target_cm}     standing reach and what to touch
// Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody } from "@/lib/admin-api";
import { asDay } from "@/lib/work";
import { dayKey } from "@/lib/timezone";

export const runtime = "nodejs";

const bad = (error: string) => Response.json({ error }, { status: 400 });
const between = (v: unknown, min: number, max: number): number | null => {
  const n = Math.round(Number(v) * 10) / 10;
  return v !== null && v !== "" && n >= min && n <= max ? n : null;
};

export async function PUT(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = (await readBody(req)) ?? {};

  if ("kg" in body) {
    const day = asDay(body.day);
    if (!day || day > dayKey(new Date())) return bad("Pick a day up to today.");
    if (body.kg === null) {
      await g.db`delete from fit_weights where day = ${day}`;
      return Response.json({ ok: true });
    }
    const kg = between(body.kg, 30, 300);
    if (!kg) return bad("Write your weight in kilos, such as 78.5.");
    await g.db`insert into fit_weights (day, kg) values (${day}, ${kg}) on conflict (day) do update set kg = excluded.kg`;
    return Response.json({ ok: true });
  }

  const reach = between(body.reach_cm, 150, 300);
  const target = between(body.target_cm, 200, 400);
  if (!reach) return bad("Standing reach is in centimetres, between 150 and 300.");
  if (!target) return bad("The target is in centimetres, between 200 and 400.");
  await g.db`insert into fit_settings (reach_cm, target_cm) values (${reach}, ${target})
             on conflict (id) do update set reach_cm = excluded.reach_cm, target_cm = excluded.target_cm, updated_at = now()`;
  return Response.json({ ok: true });
}
