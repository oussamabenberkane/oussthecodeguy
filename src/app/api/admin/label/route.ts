// POST /api/admin/label — attach a human label to a visitor
// ("Acme recruiter", "my mom", …). Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { asUuid } from "@/lib/request";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const { db, res } = await guard();
  if (res) return res;
  const body = await readBody(req);
  const visitorId = asUuid(body?.visitorId);
  if (!visitorId) return Response.json({ error: "Invalid visitor id." }, { status: 400 });
  const label = text(body?.label, 80);

  try {
    await db`update visitors set label = ${label} where id = ${visitorId}`;
  } catch {
    return Response.json({ error: "Update failed." }, { status: 500 });
  }
  return Response.json({ label });
}
