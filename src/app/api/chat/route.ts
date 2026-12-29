// Next.js Route Handler — POST /api/chat ("Ask Ouss" chatbot)
//
// One-shot, grounded Q&A about Oussama Benberkane. Mirrors the sibling
// `orkestra` route's shape (Node runtime, body-size cap, GET smoke-check) but is
// deliberately simpler: a single AI Gateway Responses call, NO streaming, NO tools, NO
// sql.js/CSV. The full reply comes back as JSON; the client fakes streaming.
//
// Contract (see ASK-OUSS-00-SHARED-SPEC §3):
//   POST { messages: { role: "user"|"assistant", content: string }[] }
//        → 200 { reply: string (markdown), media: the pictures and clips it shows }
//        → 400 malformed body / empty messages / user message > 500 chars
//        → 405 non-POST/GET method
//        → 429 IP rate limit exceeded (+ Retry-After header)
//        → 503 AI Gateway authentication unavailable
//        → 500 model call failed / timed out
//
// AI Gateway authenticates with Vercel OIDC in production or an API key locally.

import type { NextRequest } from "next/server";
import { after } from "next/server";
import { ADMIN_COOKIE, verifyAdminCookie } from "@/lib/admin-auth";
import { askModel, gatewayToken, modelId } from "@/lib/ai";
import { checkHot } from "@/lib/alerts";
import { buildSystemPrompt, withNotes } from "@/lib/chat-context";
import { chatFacts } from "@/lib/chat-lessons";
import { lastModel, modelInUse, saveModel } from "@/lib/chat-status";
import { chatMedia, dropCutMedia, mediaIn, type MediaMap } from "@/lib/chat-media";
import { database } from "@/lib/database";
import { isOwnerRequest } from "@/lib/owner";
import { builtinContent, siteContent } from "@/lib/site-content";
import { asUuid, clientIp, rateLimiter } from "@/lib/request";

export const runtime = "nodejs";

// ─────────────────────────────────────────────────────────────────────────────
// Guardrail constants
// ─────────────────────────────────────────────────────────────────────────────

const wait = rateLimiter(12, 15 * 60_000); // 12 questions per IP every 15 minutes
const MAX_INPUT_CHARS = 500;
const MAX_HISTORY = 8;
const MAX_BODY_BYTES = 64 * 1024; // four long Arabic answers fit
const MAX_OUTPUT_TOK = 1400; // room for a table

// Graceful reply when the model returns nothing, so the UI never shows an empty
// bubble.
const EMPTY_FALLBACK =
  "Hmm, I didn't quite get that. Could you say it another way?";

async function generateReply(
  messages: ChatMessage[],
  token: string,
): Promise<{ reply: string; media: MediaMap; model: string }> {
  const [content, { born, notes }] = await Promise.all([siteContent().catch(() => builtinContent), chatFacts()]);
  const { text, model } = await askModel(token, {
    instructions: buildSystemPrompt(content, new Date().toISOString().slice(0, 10), born),
    input: withNotes(messages, notes),
    maxTokens: MAX_OUTPUT_TOK,
    freeBackup: true,
  });
  const reply = dropCutMedia(text) || EMPTY_FALLBACK;
  return { reply, media: mediaIn(reply, chatMedia(content)), model };
}

// ─────────────────────────────────────────────────────────────────────────────
// Analytics: log Q&A to PostgreSQL (fire-and-forget, never blocks the reply)
// ─────────────────────────────────────────────────────────────────────────────

async function logChat(
  question: string,
  reply: string | null,
  status: "ok" | "error",
  visitorId: string | null,
  sessionId: string | null,
  owner: boolean,
) {
  const db = database();
  if (!db) return;
  try {
    await db`insert into chat_logs (session_id,visitor_id,question,reply,status,owner)
      values (${sessionId},${visitorId},${question.slice(0, MAX_INPUT_CHARS)},${reply},${status},${owner})`;
  } catch (err) {
    console.error("[chat] log failed:", err instanceof Error ? err.message : err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET — smoke check (no LLM call, never leaks the key)
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  return Response.json({
    ok: true,
    model: modelId(),
    has_api_key: Boolean(gatewayToken(req)),
    inUse: await lastModel(),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// POST — the chat endpoint
// ─────────────────────────────────────────────────────────────────────────────

type ChatRole = "user" | "assistant";
interface ChatMessage {
  role: ChatRole;
  content: string;
}

export async function POST(req: NextRequest) {
  // 1. Gateway auth guard — return 503 when no token is available.
  const token = gatewayToken(req);
  if (!token) {
    return Response.json(
      { error: "Chatbot is not configured yet." },
      { status: 503 },
    );
  }

  // 2. Body-size cap. Only the Content-Length header is checked — a chunked
  //    request without that header bypasses this, which is acceptable here.
  const contentLength = req.headers.get("content-length");
  if (contentLength !== null && Number(contentLength) > MAX_BODY_BYTES) {
    return Response.json(
      { error: "Request body is too large." },
      { status: 400 },
    );
  }

  // 3. Rate limit (per IP, sliding window). Not for the owner while signed in:
  //    only the signed cookie counts here, as anyone can set the other one.
  const signedIn = verifyAdminCookie(req.cookies.get(ADMIN_COOKIE)?.value);
  const retryAfterMs = signedIn ? 0 : wait(clientIp(req));
  if (retryAfterMs) {
    return Response.json(
      { error: "Too many messages — please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) },
      },
    );
  }

  // 4. Parse + validate body.
  let body: { messages?: unknown; vid?: unknown; sid?: unknown };
  try {
    body = (await req.json()) as { messages?: unknown; vid?: unknown; sid?: unknown };
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Optional analytics ids sent by the client tracker (see src/lib/track.ts).
  const visitorId = asUuid(body.vid);
  const sessionId = asUuid(body.sid);

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return Response.json(
      { error: "Body must include a non-empty `messages` array." },
      { status: 400 },
    );
  }

  const messages: ChatMessage[] = [];
  for (const raw of body.messages) {
    if (!raw || typeof raw !== "object") continue;
    const { role, content } = raw as { role?: unknown; content?: unknown };

    // Coerce roles to user/assistant only; drop anything else (e.g. system).
    const coercedRole: ChatRole | null =
      role === "assistant" ? "assistant" : role === "user" ? "user" : null;
    if (!coercedRole) continue;

    if (typeof content !== "string" || content.trim().length === 0) {
      return Response.json(
        { error: "Each message must have non-empty string content." },
        { status: 400 },
      );
    }

    if (coercedRole === "user" && content.length > MAX_INPUT_CHARS) {
      return Response.json(
        { error: "Message is too long (max 500 characters)." },
        { status: 400 },
      );
    }

    messages.push({ role: coercedRole, content });
  }

  if (messages.length === 0) {
    return Response.json(
      { error: "Body must include a non-empty `messages` array." },
      { status: 400 },
    );
  }

  // 5. Trim history to the last N messages.
  const trimmed = messages.slice(-MAX_HISTORY);

  // 6. Generate (one-shot). 7/8. Respond / handle errors.
  try {
    const { reply, media, model } = await generateReply(trimmed, token);
    const lastQuestion = [...trimmed].reverse().find((m) => m.role === "user")?.content ?? "";
    // The owner's questions are saved too, marked, so he can flag the answers.
    const owner = isOwnerRequest(req);
    after(async () => {
      await saveModel(model);
      await logChat(lastQuestion, reply, "ok", visitorId, sessionId, owner);
      if (visitorId && !owner) await checkHot(sessionId, visitorId);
    });
    return Response.json({ reply, media, inUse: modelInUse(model) });
  } catch (err) {
    // Log the real error server-side only — never leak provider errors out.
    console.error(
      "[chat] generate failed:",
      err instanceof Error ? err.message : err,
    );
    const lastQuestion = [...trimmed].reverse().find((m) => m.role === "user")?.content ?? "";
    const owner = isOwnerRequest(req);
    after(() => logChat(lastQuestion, null, "error", visitorId, sessionId, owner));
    return Response.json(
      { error: "Something went wrong generating a reply. Please try again." },
      { status: 500 },
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Any other method → 405
// ─────────────────────────────────────────────────────────────────────────────

export async function PUT() {
  return methodNotAllowed();
}
export async function DELETE() {
  return methodNotAllowed();
}
export async function PATCH() {
  return methodNotAllowed();
}

function methodNotAllowed() {
  return Response.json(
    { error: "Method not allowed." },
    { status: 405, headers: { Allow: "GET, POST" } },
  );
}
