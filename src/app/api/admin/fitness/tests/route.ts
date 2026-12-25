// /api/admin/fitness/tests   POST {day, kind, value} → {best} · DELETE ?id=
// Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody } from "@/lib/admin-api";
import { isTest, TESTS } from "@/lib/fitness";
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
  if (!isTest(body.kind)) return bad("Unknown test.");
  if (!day || day > dayKey(new Date())) return bad("Pick a day up to today.");
  const { label, unit, min, max, higher } = TESTS[body.kind];
  const value = Math.round(Number(body.value) * 100) / 100;
  if (!(value >= min && value <= max)) return bad(`${label} is between ${min} and ${max} ${unit}.`);
  const [before] = await g.db<{ best: number | null }[]>`
    select (case when ${higher} then max(value) else min(value) end)::float8 as best from fit_tests where kind = ${body.kind}`;
  await g.db`insert into fit_tests (day, kind, value) values (${day}, ${body.kind}, ${value})`;
  return Response.json({ best: before.best !== null && (higher ? value > before.best : value < before.best) });
}

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = asUuid(req.nextUrl.searchParams.get("id"));
  const rows = id ? await g.db`delete from fit_tests where id = ${id} returning id` : [];
  return rows.length ? Response.json({ ok: true }) : bad("Unknown result.", 404);
}
