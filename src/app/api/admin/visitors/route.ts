// DELETE /api/admin/visitors?id= — removes everything stored about one visitor,
// for when someone asks (the privacy page tells them they can).

import type { NextRequest } from "next/server";
import { guard } from "@/lib/admin-api";
import { asUuid } from "@/lib/request";

export const runtime = "nodejs";

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = asUuid(req.nextUrl.searchParams.get("id"));
  if (!id) return Response.json({ error: "Unknown visitor." }, { status: 400 });
  try {
    await g.db.begin(async (tx) => {
      await tx`delete from alerts where visitor_id = ${id}`;
      await tx`delete from contact_messages where visitor_id = ${id}`;
      await tx`delete from chat_logs where visitor_id = ${id}`;
      await tx`delete from events where visitor_id = ${id}
        or session_id in (select id from sessions where visitor_id = ${id})`;
      await tx`delete from sessions where visitor_id = ${id}`;
      await tx`delete from visitors where id = ${id}`;
    });
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[admin] visitor delete failed:", err instanceof Error ? err.message : err);
    return Response.json({ error: "Couldn't delete this visitor's data." }, { status: 500 });
  }
}
