// POST /api/admin/email — sends one email from the owner's Gmail.
//   {id, subject, body}  answers a contact message, then marks it done
//   {to, subject, body}  writes to anyone
// signed: false leaves the signature out; the email then ends with the name.
// Admin-cookie gated. A reply's address comes from the database, not the request.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { oneLine } from "@/lib/email-draft";
import { languageOf, personalEmail } from "@/lib/email-template";
import { sendGmail } from "@/lib/gmail";
import { LANGS } from "@/lib/i18n";
import { rateLimiter } from "@/lib/request";
import { findMessage, type ContactMessage } from "./message";

export const runtime = "nodejs";
export const maxDuration = 300;

const ADDRESS_RE = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/;
const wait = rateLimiter(30, 60 * 60_000);
const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  const subject = oneLine(text(body?.subject, 200) ?? "");
  const content = text(body?.body, 20_000)?.replace(/\r\n/g, "\n");
  if (!subject) return bad("Add a subject first.");
  if (!content) return bad("Write the email first.");

  let message: ContactMessage | null = null;
  if (body?.id) {
    try {
      message = await findMessage(g.db, body.id);
    } catch {
      return bad("Couldn't load the message. Nothing was sent.", 500);
    }
    if (!message) return bad("Unknown message.", 404);
  }
  const to = message ? message.reply_to : text(body?.to, 254);
  if (!to || !ADDRESS_RE.test(to)) return bad("That email address doesn't look right.");
  if (wait("owner")) return bad("That's 30 emails in an hour. Try again later.", 429);

  const siteLang = LANGS.find((l) => l === message?.lang);
  const email = personalEmail({
    body: content,
    lang: languageOf(content, siteLang),
    signed: body?.signed !== false,
    quote: message && {
      message: message.message,
      sentAt: new Date(message.created_at),
      lang: languageOf(message.message, siteLang),
    },
  });
  const error = await sendGmail({ to: [to], subject, ...email });
  if (error) return bad(error, 502);

  // It has gone out, so a failure here must not look like a failed send.
  if (message) {
    const { id } = message;
    await g.db
      .begin(async (tx) => {
        await tx`update contact_messages set done_at = coalesce(done_at, now()) where id = ${id}`;
        await tx`update alerts set read_at = now()
          where kind = 'message' and ref = ${`message:${id}`} and read_at is null`;
      })
      .catch((err) => console.error("[email] couldn't mark done:", err instanceof Error ? err.message : err));
  }
  return Response.json({ ok: true, to });
}
