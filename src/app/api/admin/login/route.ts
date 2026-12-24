// POST /api/admin/login — exchange the portrait PIN for a session cookie.
// DELETE — log out.
//
// The PIN has five digits, so the limits are what protect it:
//   • 10 tries per 15 minutes from one IP
//   • 100 tries per day from everyone together, so spreading guesses over many
//     IPs doesn't help. An owner who is already signed in isn't affected.
// Both are counted in the database, behind a lock, so parallel requests and
// several server instances share them.

import type { NextRequest } from "next/server";
import { cookies } from "next/headers";
import {
  ADMIN_COOKIE,
  adminConfigured,
  sessionToken,
  verifyPortraitPin,
} from "@/lib/admin-auth";
import { database } from "@/lib/database";
import { clientIp, rateLimiter } from "@/lib/request";

export const runtime = "nodejs";

const PER_IP = 10;
const PER_IP_MINUTES = 15;
const EVERYONE_PER_DAY = 100;
const COOKIE_MAX_AGE_S = 30 * 24 * 3600;

const burst = rateLimiter(PER_IP, PER_IP_MINUTES * 60_000);

/** Records the attempt and says whether it may go ahead. */
async function attemptAllowed(ip: string): Promise<boolean> {
  if (burst(ip)) return false;
  const db = database();
  if (!db) return true; // the per-instance limit above still applies
  try {
    return await db.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtext('admin-login'))`;
      const [n] = await tx<{ mine: number; everyone: number }[]>`
        select (count(*) filter (where ip = ${ip}
                 and created_at > now() - make_interval(mins => ${PER_IP_MINUTES})))::int as mine,
               count(*)::int as everyone
        from login_attempts where created_at > now() - interval '1 day'`;
      if (n.mine >= PER_IP || n.everyone >= EVERYONE_PER_DAY) return false;
      await tx`insert into login_attempts (ip) values (${ip})`;
      return true;
    });
  } catch (err) {
    console.error("[login] attempt log failed:", err instanceof Error ? err.message : err);
    return true;
  }
}

export async function POST(req: NextRequest) {
  if (!adminConfigured()) {
    return Response.json({ error: "Admin is not configured." }, { status: 503 });
  }
  const ip = clientIp(req);
  if (!(await attemptAllowed(ip))) {
    return Response.json(
      { error: "Too many attempts — try again later." },
      { status: 429 },
    );
  }

  let valid = false;
  try {
    const body = await req.json();
    valid = typeof body?.pin === "string" && verifyPortraitPin(body.pin);
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!valid) {
    return Response.json({ error: "Wrong code." }, { status: 401 });
  }

  const token = sessionToken();
  if (!token) {
    return Response.json({ error: "Admin is not configured." }, { status: 503 });
  }

  // The right code clears this address's own typos.
  const db = database();
  if (db) await db`delete from login_attempts where ip = ${ip}`.catch(() => {});

  const store = await cookies();
  store.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_S,
  });
  return new Response(null, { status: 204 });
}

export async function DELETE() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
  return new Response(null, { status: 204 });
}
