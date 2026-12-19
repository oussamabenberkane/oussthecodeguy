// /api/admin/chat-flag — mark an Ask Ouss reply as wrong (with a note), or clear the mark.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  const chatId = Number(body?.chatId);
  if (!Number.isSafeInteger(chatId) || chatId <= 0) {
    return Response.json({ error: "Unknown question." }, { status: 400 });
  }
  try {
    if (body?.flagged === false) {
      await g.db`delete from chat_flags where chat_id = ${chatId}`;
      return Response.json({ flagged: false });
    }
    const note = text(body?.note, 400);
    await g.db`insert into chat_flags (chat_id, note) values (${chatId}, ${note})
      on conflict (chat_id) do update set note = excluded.note`;
    return Response.json({ flagged: true, note });
  } catch {
    return Response.json({ error: "Couldn't update the flag." }, { status: 500 });
  }
}
