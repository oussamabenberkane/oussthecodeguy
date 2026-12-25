// PUT /api/admin/fitness/plan {days: [7 days, Sunday first], goal?}   replaces the week
// Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody } from "@/lib/admin-api";
import { cleanWeek, isGoal } from "@/lib/fitness";

export const runtime = "nodejs";

export async function PUT(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  const days = cleanWeek(body?.days);
  if (!days || (body?.goal !== undefined && !isGoal(body.goal))) {
    return Response.json({ error: "That week isn't complete. Nothing was saved." }, { status: 400 });
  }
  await g.db.begin(async (tx) => {
    for (const [weekday, d] of days.entries()) {
      await tx`
        insert into fit_plan (weekday, kind, title, items)
        values (${weekday}, ${d.kind}, ${d.title}, ${JSON.stringify(d.items)}::text::jsonb)
        on conflict (weekday) do update set kind = excluded.kind, title = excluded.title, items = excluded.items, updated_at = now()`;
    }
    if (isGoal(body?.goal)) {
      await tx`insert into fit_settings (goal) values (${body.goal})
               on conflict (id) do update set goal = excluded.goal, updated_at = now()`;
    }
  });
  return Response.json({ ok: true });
}
