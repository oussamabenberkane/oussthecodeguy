// /api/admin/watchlist — companies to watch for. POST add · DELETE remove.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  const name = text(body?.name, 80);
  if (!name) return Response.json({ error: "Add the company name." }, { status: 400 });
  // The keyword defaults to the name; it's matched inside the visitor's network name.
  const match = text(body?.match, 80) ?? name;
  if (match.length < 3) {
    return Response.json({ error: "Use a keyword of at least 3 characters." }, { status: 400 });
  }
  try {
    await g.db`insert into watchlist (name, match) values (${name}, ${match})`;
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn't save the company." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!UUID_RE.test(id)) return Response.json({ error: "Unknown company." }, { status: 400 });
  try {
    await g.db`delete from watchlist where id = ${id}`;
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn't remove the company." }, { status: 500 });
  }
}
