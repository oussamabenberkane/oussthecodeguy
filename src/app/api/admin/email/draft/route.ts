// POST /api/admin/email/draft {text, subject?, id?} → {subject, body}
// Turns rough notes into an email. `id` is the contact message being answered.
// Nothing is saved or sent. Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { askModel, gatewayToken } from "@/lib/ai";
import { draftInput, draftInstructions, oneLine, parseDraft } from "@/lib/email-draft";
import { profile } from "@/lib/portfolio";
import { rateLimiter } from "@/lib/request";
import { findMessage } from "../message";

export const runtime = "nodejs";

const wait = rateLimiter(60, 60 * 60_000);

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const token = gatewayToken(req);
  if (!token) {
    return Response.json(
      { error: "The AI isn't connected here. You can still write the email yourself." },
      { status: 503 },
    );
  }
  const body = await readBody(req);
  const notes = text(body?.text, 5000);
  if (!notes) return Response.json({ error: "Write a few words first." }, { status: 400 });
  if (wait("owner")) {
    return Response.json({ error: "That's 60 drafts in an hour. Try again later." }, { status: 429 });
  }

  try {
    const message = body?.id ? await findMessage(g.db, body.id) : null;
    if (body?.id && !message) return Response.json({ error: "Unknown message." }, { status: 404 });
    const subject = oneLine(text(body?.subject, 200) ?? "");
    const answer = await askModel(token, {
      instructions: draftInstructions(profile.name, new Date().toISOString().slice(0, 10)),
      input: draftInput(notes, subject, message?.message),
      maxTokens: 3000,
    });
    const draft = answer.cut ? null : parseDraft(answer.text);
    if (!draft) throw new Error(answer.cut ? "answer was cut short" : "answer held no email");
    return Response.json({ subject: draft.subject || subject, body: draft.body });
  } catch (err) {
    console.error("[email] draft failed:", err instanceof Error ? err.message : err);
    return Response.json(
      { error: "The AI couldn't write it this time. Your text is unchanged, so try again." },
      { status: 502 },
    );
  }
}
