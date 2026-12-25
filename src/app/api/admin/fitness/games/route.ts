// /api/admin/fitness/games   POST {id?, day, won, points…, feel, note} adds or, with an id, corrects · DELETE ?id=
// Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { STAT_KEYS, STATS, type Stat } from "@/lib/fitness";
import { asUuid } from "@/lib/request";
import { dayKey } from "@/lib/timezone";
import { asDay } from "@/lib/work";

export const runtime = "nodejs";

const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = (await readBody(req)) ?? {};
  const day = asDay(body.day);
  if (!day || day > dayKey(new Date())) return bad("Pick a day up to today.");
  const stats = {} as Record<Stat, number>;
  for (const key of STAT_KEYS) {
    const n = Number(body[key] ?? 0);
    if (!Number.isInteger(n) || n < 0 || n > (key === "points" ? 200 : 99)) return bad(`Check the ${STATS[key].toLowerCase()}.`);
    stats[key] = n;
  }
  const feel = Number.isInteger(body.feel) && Number(body.feel) >= 1 && Number(body.feel) <= 5 ? Number(body.feel) : null;
  const row = { day, won: typeof body.won === "boolean" ? body.won : null, ...stats, feel, note: text(body.note, 500) };
  if (body.id !== undefined) {
    const id = asUuid(body.id);
    const rows = id ? await g.db`update fit_games set ${g.db(row)} where id = ${id} returning id` : [];
    return rows.length ? Response.json({ id }) : bad("Unknown game.", 404);
  }
  const [{ id }] = await g.db<{ id: string }[]>`insert into fit_games ${g.db(row)} returning id`;
  return Response.json({ id });
}

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = asUuid(req.nextUrl.searchParams.get("id"));
  const rows = id ? await g.db`delete from fit_games where id = ${id} returning id` : [];
  return rows.length ? Response.json({ ok: true }) : bad("Unknown game.", 404);
}
