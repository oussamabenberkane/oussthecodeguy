// /api/admin/chat-note — correct what Ask Ouss learned from a flag, or remove it.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { cleanWords, MAX_NOTE, NOTE_KINDS } from "@/lib/chat-notes";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  const id = Number(body?.id);
  const note = text(body?.note, MAX_NOTE);
  const words = cleanWords(body?.words);
  const kind = NOTE_KINDS.find((k) => k.value === body?.kind)?.value;
  if (!Number.isSafeInteger(id) || id <= 0 || !kind) {
    return Response.json({ error: "Unknown note." }, { status: 400 });
  }
  if (!note) return Response.json({ error: "Write the note first." }, { status: 400 });
  if (kind === "answer" && !words.length) {
    return Response.json({ error: "Add at least one search word." }, { status: 400 });
  }
  try {
    const rows = await g.db`update chat_notes set note = ${note}, words = ${words}, kind = ${kind}, updated_at = now()
      where id = ${id} returning id`;
    if (!rows.length) return Response.json({ error: "This note no longer exists." }, { status: 404 });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn't save the note." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = Number((await readBody(req))?.id);
  if (!Number.isSafeInteger(id) || id <= 0) return Response.json({ error: "Unknown note." }, { status: 400 });
  try {
    await g.db`delete from chat_notes where id = ${id}`;
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn't delete the note." }, { status: 500 });
  }
}
