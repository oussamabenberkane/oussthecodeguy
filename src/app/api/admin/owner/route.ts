// POST /api/admin/owner — mark the signed-in browser as the owner's.

import { cookies } from "next/headers";
import { guard, readBody } from "@/lib/admin-api";
import { OWNER_COOKIE } from "@/lib/owner";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_AGE_S = 400 * 24 * 3600; // the longest browsers allow; renewed on each admin visit

export async function POST(req: Request) {
  const { db, res } = await guard();
  if (res) return res;

  const store = await cookies();
  store.set(OWNER_COOKIE, "1", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_S,
  });

  const vid = (await readBody(req))?.vid;
  if (typeof vid === "string" && UUID_RE.test(vid)) {
    await db`insert into admin_settings (key, value) values (${`owner:${vid.toLowerCase()}`}, 'true'::jsonb)
      on conflict (key) do nothing`;
  }
  return new Response(null, { status: 204 });
}
