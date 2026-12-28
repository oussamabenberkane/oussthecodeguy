// POST /api/admin/work/goal   {minutes}: hours a day to work, 0 for no goal.
// Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody } from "@/lib/admin-api";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const minutes = (await readBody(req))?.minutes;
  if (!Number.isInteger(minutes) || Number(minutes) < 0 || Number(minutes) > 16 * 60) {
    return Response.json({ error: "A goal is between 0 and 16 hours." }, { status: 400 });
  }
  await g.db`insert into admin_settings (key, value) values ('work_goal', to_jsonb(${Number(minutes)}::int))
    on conflict (key) do update set value = excluded.value`;
  return Response.json({ ok: true });
}
