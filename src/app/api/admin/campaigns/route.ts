// /api/admin/campaigns — application links (?ref=<code>) the owner hands out.
// POST create · PATCH update status/notes · DELETE remove. Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody, slug, text } from "@/lib/admin-api";

export const runtime = "nodejs";

const STATUSES = ["planned", "sent", "replied", "interview", "offer", "closed"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  const company = text(body?.company, 80);
  if (!company) return Response.json({ error: "Add the company name." }, { status: 400 });
  const role = text(body?.role, 80);
  const code =
    slug(text(body?.code, 60) ?? "") || slug([company, role].filter(Boolean).join(" "));
  if (!code) return Response.json({ error: "Use letters or numbers in the code." }, { status: 400 });
  try {
    const [row] = await g.db`insert into campaigns (code, company, role, notes)
      values (${code}, ${company}, ${role}, ${text(body?.notes, 400)}) returning id, code`;
    return Response.json(row);
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      return Response.json({ error: `The code "${code}" is already used. Pick another.` }, { status: 409 });
    }
    return Response.json({ error: "Couldn't save the link." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  const id = typeof body?.id === "string" ? body.id : "";
  if (!UUID_RE.test(id)) return Response.json({ error: "Unknown application." }, { status: 400 });

  const patch: Record<string, string | null> = {};
  if (typeof body?.status === "string") {
    if (!STATUSES.includes(body.status)) {
      return Response.json({ error: "Unknown status." }, { status: 400 });
    }
    patch.status = body.status;
  }
  if ("notes" in (body ?? {})) patch.notes = text(body?.notes, 400);
  if (Object.keys(patch).length === 0) return Response.json({ ok: true });
  try {
    await g.db`update campaigns set ${g.db(patch)}, updated_at = now() where id = ${id}`;
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn't update the application." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!UUID_RE.test(id)) return Response.json({ error: "Unknown application." }, { status: 400 });
  try {
    await g.db`delete from campaigns where id = ${id}`;
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn't remove the application." }, { status: 500 });
  }
}
