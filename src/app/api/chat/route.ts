// Next.js Route Handler — POST /api/chat ("Ask Ouss" chatbot)
//
// One-shot, grounded Q&A about Oussama Benberkane. Mirrors the sibling
// `orkestra` route's shape (Node runtime, body-size cap, GET smoke-check) but is
// deliberately simpler: a single AI Gateway Responses call, NO tools, NO sql.js/CSV.
//
// Contract (see ASK-OUSS-00-SHARED-SPEC §3):
//   POST { messages: { role: "user"|"assistant", content: string, job?: true }[],
//          stream?: true, lang?, page?: slug of the project page it is asked from }
//        → 200 with `stream`: one JSON object per line, see ChatEvent in chat-stream.ts
//        → 200 without: { reply: string (markdown), media: what it shows, inUse, ticket }
//        → 400 malformed body / empty messages / user message > 500 chars (6000 for `job`)
//        → 405 non-POST/GET method
//        → 429 IP rate limit exceeded (+ Retry-After header)
//        → 503 AI Gateway authentication unavailable
//        → 500 model call failed / timed out
//
// AI Gateway authenticates with Vercel OIDC in production or an API key locally.

import type { NextRequest } from "next/server";
import { after } from "next/server";
import { ADMIN_COOKIE, answerTicket, verifyAdminCookie } from "@/lib/admin-auth";
import { gatewayToken, modelId, streamModel } from "@/lib/ai";
import { checkHot } from "@/lib/alerts";
import { buildSystemPrompt, jobTask, pageTask, withNotes } from "@/lib/chat-context";
import { chatFacts } from "@/lib/chat-lessons";
import { lastModel, modelInUse, saveModel } from "@/lib/chat-status";
import { chatMedia, dropCutMedia, mediaIn } from "@/lib/chat-media";
import { JOB_PREFIX, MAX_JOB, MAX_QUESTION, type ChatEvent, type ChatResult } from "@/lib/chat-stream";
import { database } from "@/lib/database";
import { LANGS, type Lang } from "@/lib/i18n";
import { isOwnerRequest } from "@/lib/owner";
import { builtinContent, siteContent } from "@/lib/site-content";
import { asUuid, clientIp, rateLimiter } from "@/lib/request";

export const runtime = "nodejs";
export const maxDuration = 120; // three models, each given its time

// ─────────────────────────────────────────────────────────────────────────────
// Guardrail constants
// ─────────────────────────────────────────────────────────────────────────────

const wait = rateLimiter(12, 15 * 60_000); // 12 questions per IP every 15 minutes
const MAX_HISTORY = 8;
const MAX_BODY_BYTES = 64 * 1024; // four long Arabic answers fit
const MAX_OUTPUT_TOK = 1400; // room for a table
const MAX_JOB_TOK = 2400; // a table of eight rows, in Arabic too

// Graceful reply when the model returns nothing, so the UI never shows an empty
// bubble.
const EMPTY_FALLBACK =
  "Hmm, I didn't quite get that. Could you say it another way?";

interface Asked {
  messages: ChatMessage[];
  lang: Lang;
  page: string;
}

/** Writes one answer, sending what the page needs to draw it as it grows. */
async function generateReply(
  { messages, lang, page }: Asked,
  token: string,
  send: (event: ChatEvent) => void,
  stop: AbortSignal,
): Promise<Pick<ChatResult, "reply" | "media"> & { model: string }> {
  const [content, { born, notes }] = await Promise.all([siteContent().catch(() => builtinContent), chatFacts()]);
  const all = chatMedia(content);
  send({ type: "start", media: all });
  const job = !!messages.findLast((m) => m.role === "user")?.job;
  const input = messages.map(({ role, content }) => ({ role, content }));
  const { text, model } = await streamModel(
    token,
    {
      instructions:
        buildSystemPrompt(content, new Date().toISOString().slice(0, 10), born) +
        (job ? jobTask(lang) : pageTask(content, page)),
      input: withNotes(input, job ? [] : notes),
      maxTokens: job ? MAX_JOB_TOK : MAX_OUTPUT_TOK,
      freeBackup: true,
    },
    (piece) => send({ type: "text", text: piece }),
    stop,
  );
  const reply = dropCutMedia(text) || EMPTY_FALLBACK;
  return { reply, media: mediaIn(reply, all), model };
}

// ─────────────────────────────────────────────────────────────────────────────
// Analytics: log Q&A to PostgreSQL. Never throws; gives the id a rating needs.
// ─────────────────────────────────────────────────────────────────────────────

async function logChat(
  question: string,
  reply: string | null,
  status: "ok" | "error",
  visitorId: string | null,
  sessionId: string | null,
  owner: boolean,
): Promise<string | null> {
  const db = database();
  if (!db) return null;
  try {
    const [row] = await db<{ id: string }[]>`
      insert into chat_logs (session_id,visitor_id,question,reply,status,owner)
      values (${sessionId},${visitorId},${question},${reply},${status},${owner}) returning id::text as id`;
    return row.id;
  } catch (err) {
    console.error("[chat] log failed:", err instanceof Error ? err.message : err);
    return null;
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
  job?: boolean; // a pasted job offer, which may be long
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
  type Body = Partial<Record<"messages" | "vid" | "sid" | "stream" | "lang" | "page", unknown>>;
  let body: Body;
  try {
    body = ((await req.json()) ?? {}) as Body;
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
    const { role, content, job } = raw as { role?: unknown; content?: unknown; job?: unknown };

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

    const isJob = coercedRole === "user" && job === true;
    const max = isJob ? MAX_JOB : MAX_QUESTION;
    if (coercedRole === "user" && content.length > max) {
      return Response.json(
        { error: `Message is too long (max ${max} characters).` },
        { status: 400 },
      );
    }

    messages.push({ role: coercedRole, content, ...(isJob && { job: true }) });
  }

  if (messages.length === 0) {
    return Response.json(
      { error: "Body must include a non-empty `messages` array." },
      { status: 400 },
    );
  }

  // 5. Trim history to the last N messages.
  const trimmed = messages.slice(-MAX_HISTORY);

  // 6. Generate, save, answer.
  const asked: Asked = {
    messages: trimmed,
    lang: LANGS.find((l) => l === body.lang) ?? "en",
    page: typeof body.page === "string" ? body.page : "",
  };
  const last = trimmed.findLast((m) => m.role === "user");
  // Of a job offer, the start is enough to know it by.
  const question = ((last?.job ? JOB_PREFIX : "") + (last?.content ?? "")).slice(0, MAX_QUESTION);
  // The owner's questions are saved too, marked, so he can flag the answers.
  const owner = isOwnerRequest(req);

  let used = "";
  const answer = async (send: (event: ChatEvent) => void, stop: AbortSignal): Promise<ChatResult | null> => {
    try {
      const { reply, media, model } = await generateReply(asked, token, send, stop);
      const id = await logChat(question, reply, "ok", visitorId, sessionId, owner);
      used = model;
      return { reply, media, inUse: modelInUse(model), ticket: (id && answerTicket(id)) || undefined };
    } catch (err) {
      // Stopped before the first word: nothing went wrong.
      if (!stop.aborted) {
        // Log the real error server-side only — never leak provider errors out.
        console.error("[chat] generate failed:", err instanceof Error ? err.message : err);
      }
      await logChat(question, null, stop.aborted ? "ok" : "error", visitorId, sessionId, owner);
      return null;
    }
  };
  let result: Promise<ChatResult | null> | undefined;
  after(async () => {
    if (!(await result)) return;
    await saveModel(used);
    if (visitorId && !owner) await checkHot(sessionId, visitorId);
  });

  if (body.stream !== true) {
    // Pages opened before answers were streamed.
    result = answer(() => {}, req.signal);
    const whole = await result;
    return whole
      ? Response.json(whole)
      : Response.json({ error: "Something went wrong generating a reply. Please try again." }, { status: 500 });
  }

  const left = new AbortController(); // the visitor pressed stop, or closed the page
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: ChatEvent) => {
        if (!left.signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      result = answer(send, AbortSignal.any([left.signal, req.signal]));
      void result.then((whole) => {
        send(whole ? { type: "done", ...whole } : { type: "error" });
        if (!left.signal.aborted) controller.close();
      }).catch(() => {}); // the reader went away meanwhile
    },
    cancel() {
      left.abort();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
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
