// POST /api/contact — a message from the contact popup.
//
// It is saved before the visitor is told it was sent. The alert (admin feed,
// plus email when Resend is set up) follows after the response.

import type { NextRequest } from "next/server";
import { after } from "next/server";
import { readBody, text } from "@/lib/admin-api";
import { raiseAlert } from "@/lib/alerts";
import { database } from "@/lib/database";
import { LANGS } from "@/lib/i18n";
import { isOwnerRequest } from "@/lib/owner";
import { asUuid, clientIp, rateLimiter } from "@/lib/request";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 16 * 1024;
const MAX_MESSAGE = 2000;
const wait = rateLimiter(5, 60 * 60_000); // messages per IP per hour

export async function POST(req: NextRequest) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return Response.json({ error: "Message is too long." }, { status: 413 });
  }
  const body = await readBody(req);
  const message = text(body?.message, MAX_MESSAGE);
  const reply = text(body?.reply, 200);
  if (!message) return Response.json({ error: "Write a message first." }, { status: 400 });
  if (reply && !/^\S+@\S+\.\S+$/.test(reply)) {
    return Response.json({ error: "That email doesn't look right." }, { status: 400 });
  }
  // The hidden field was filled in: a bot. Answer as usual so it doesn't retry.
  if (text(body?.website, 10)) return Response.json({ ok: true });

  const retryAfter = wait(clientIp(req));
  if (retryAfter) {
    return Response.json(
      { error: "Too many messages. Try again later." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(retryAfter / 1000)) } },
    );
  }

  const db = database();
  if (!db) return Response.json({ error: "Messages are unavailable." }, { status: 503 });
  const lang = LANGS.find((l) => l === body?.lang) ?? null;
  // The owner's own test shouldn't be tied to (and hidden with) their browser.
  const owner = isOwnerRequest(req);
  const visitorId = owner ? null : asUuid(body?.vid);
  const sessionId = owner ? null : asUuid(body?.sid);

  try {
    const [row] = await db<{ id: string }[]>`
      insert into contact_messages (message, reply_to, lang, visitor_id, session_id)
      values (${message}, ${reply}, ${lang}, ${visitorId}, ${sessionId}) returning id::text as id`;
    after(() =>
      raiseAlert({
        kind: "message",
        ref: `message:${row.id}`,
        title: reply ? `New message from ${reply}` : "New message from your site",
        body: message,
        visitorId,
        sessionId,
        replyTo: reply,
      }),
    );
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[contact] save failed:", err instanceof Error ? err.message : err);
    return Response.json({ error: "Couldn't save the message." }, { status: 503 });
  }
}
