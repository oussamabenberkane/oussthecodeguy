// Admin sessions are signed with ADMIN_PASSWORD, after portrait PIN verification.
//
// The session cookie value is HMAC-SHA256(password, fixed label): stateless,
// verifiable on any instance, and rotating the password invalidates every
// existing session. Server-only (node:crypto) — never import client-side.

import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "ouss-admin-session";
const TOKEN_LABEL = "ouss-portrait-session-v2";

function secret(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw || pw.length < 8 || pw.startsWith("your-")) return null;
  return pw;
}

export function adminConfigured(): boolean {
  return secret() !== null;
}

export function sessionToken(): string | null {
  const s = secret();
  if (!s) return null;
  return createHmac("sha256", s).update(TOKEN_LABEL).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  // Compare same-length buffers only; length leak is fine (token length is public).
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

const answerSign = (id: string) => {
  const s = secret();
  return s && createHmac("sha256", s).update(`ouss-chat-answer:${id}`).digest("hex").slice(0, 32);
};

/** Lets whoever got an Ask Ouss answer rate it, and nobody rate the others. */
export function answerTicket(id: string): string | null {
  const sign = answerSign(id);
  return sign && `${id}.${sign}`;
}

/** The id of the answer a ticket is for, or null when it isn't genuine. */
export function readAnswerTicket(ticket: unknown): string | null {
  const [, id, sign] = (typeof ticket === "string" && /^(\d{1,15})\.([0-9a-f]{32})$/.exec(ticket)) || [];
  const expected = id && answerSign(id);
  return expected && safeEqual(sign, expected) ? id : null;
}

export function verifyPortraitPin(candidate: string): boolean {
  const pin = process.env.ADMIN_PORTRAIT_PIN?.trim();
  return !!pin && /^\d{5}$/.test(candidate) && safeEqual(candidate, pin);
}

export function verifyAdminCookie(value: string | null | undefined): boolean {
  const expected = sessionToken();
  return Boolean(expected && value && safeEqual(value, expected));
}
