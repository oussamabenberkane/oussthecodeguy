// PUT /api/admin/work/quote-profile   the sender and defaults of every quote. Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody } from "@/lib/admin-api";
import { profile } from "@/lib/portfolio";
import { cleanProfile } from "@/lib/quote";
import { saveQuoteProfile } from "@/lib/quote-data";

export const runtime = "nodejs";

export async function PUT(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  if (!body) return Response.json({ error: "Nothing to save." }, { status: 400 });
  await saveQuoteProfile(g.db, cleanProfile(body, profile));
  return Response.json({ ok: true });
}
