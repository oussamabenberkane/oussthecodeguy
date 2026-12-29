// /api/admin/chat-flag — mark an Ask Ouss reply as wrong (with a note), or clear the mark.
// The note is also prepared for matching, see chat-lessons.ts.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { gatewayToken } from "@/lib/ai";
import { prepareNote } from "@/lib/chat-lessons";
import { MAX_NOTE } from "@/lib/chat-notes";

export const runtime = "nodejs";
export const maxDuration = 90;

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
      await g.db.begin(async (tx) => {
        await tx`delete from chat_notes where chat_id = ${chatId}`;
        await tx`delete from chat_flags where chat_id = ${chatId}`;
      });
      return Response.json({ flagged: false });
    }
    const note = text(body?.note, MAX_NOTE);
    const [before] = await g.db<{ question: string | null; note: string | null; ready: boolean }[]>`
      select c.question, f.note, n.id is not null as ready from chat_logs c
      left join chat_flags f on f.chat_id = c.id left join chat_notes n on n.chat_id = c.id
      where c.id = ${chatId}`;
    await g.db`insert into chat_flags (chat_id, note) values (${chatId}, ${note})
      on conflict (chat_id) do update set note = excluded.note`;
    if (!note) await g.db`delete from chat_notes where chat_id = ${chatId}`;
    // Saving the same words again keeps what he corrected by hand.
    else if (!before?.ready || before.note !== note) {
      await prepareNote(g.db, gatewayToken(req), chatId, note, before?.question ?? "");
    }
    return Response.json({ flagged: true, note });
  } catch {
    return Response.json({ error: "Couldn't update the flag." }, { status: 500 });
  }
}
