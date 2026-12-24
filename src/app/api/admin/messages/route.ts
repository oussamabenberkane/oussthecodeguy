// /api/admin/messages — messages from the contact popup.
// PATCH {id, done} mark handled or reopen · DELETE ?id= remove. Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody } from "@/lib/admin-api";

export const runtime = "nodejs";

const ID_RE = /^\d{1,18}$/;

export async function PATCH(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  const id = String(body?.id ?? "");
  if (!ID_RE.test(id) || typeof body?.done !== "boolean") {
    return Response.json({ error: "Unknown message." }, { status: 400 });
  }
  try {
    await g.db`update contact_messages set done_at = ${body.done ? g.db`now()` : null} where id = ${id}`;
    if (body.done) {
      await g.db`update alerts set read_at = now()
        where kind = 'message' and ref = ${`message:${id}`} and read_at is null`;
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn't update the message." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!ID_RE.test(id)) return Response.json({ error: "Unknown message." }, { status: 400 });
  try {
    // The alert repeats the message text, so it goes too.
    await g.db.begin(async (tx) => {
      await tx`delete from alerts where kind = 'message' and ref = ${`message:${id}`}`;
      await tx`delete from contact_messages where id = ${id}`;
    });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn't delete the message." }, { status: 500 });
  }
}
