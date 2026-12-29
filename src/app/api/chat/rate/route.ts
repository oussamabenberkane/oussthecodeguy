// POST /api/chat/rate { ticket, helpful } — a visitor says whether an answer helped.
// The ticket came with the answer, so nobody can rate someone else's.

import type { NextRequest } from "next/server";
import { readAnswerTicket } from "@/lib/admin-auth";
import { readBody } from "@/lib/admin-api";
import { database } from "@/lib/database";
import { clientIp, rateLimiter } from "@/lib/request";

export const runtime = "nodejs";

const wait = rateLimiter(40, 15 * 60_000);

export async function POST(req: NextRequest) {
  const body = await readBody(req);
  const id = readAnswerTicket(body?.ticket);
  if (!id || typeof body?.helpful !== "boolean") return Response.json({ error: "Unknown answer." }, { status: 400 });
  if (wait(clientIp(req))) return Response.json({ error: "Too many ratings." }, { status: 429 });
  const db = database();
  if (!db) return Response.json({ error: "Ratings are unavailable." }, { status: 503 });
  try {
    await db`insert into chat_ratings (chat_id, helpful) values (${id}, ${body.helpful})
      on conflict (chat_id) do update set helpful = excluded.helpful, created_at = now()`;
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[chat] rating failed:", err instanceof Error ? err.message : err);
    return Response.json({ error: "Couldn't save the rating." }, { status: 503 });
  }
}
