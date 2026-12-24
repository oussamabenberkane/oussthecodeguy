// /api/admin/campaigns — application links (?ref=<code>) the owner hands out.
// POST create · PATCH update status, notes, follow-up date or page · DELETE remove. Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody, slug, text } from "@/lib/admin-api";
import { LINK_TARGETS } from "@/lib/link-target";
import { asUuid } from "@/lib/request";

export const runtime = "nodejs";

const STATUSES = ["planned", "sent", "replied", "interview", "offer", "closed"];
const isTarget = (v: unknown): v is string => LINK_TARGETS.some((t) => t.target === v);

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
  const target = body?.target ?? "/";
  if (!isTarget(target)) return Response.json({ error: "Pick a page from the list." }, { status: 400 });
  try {
    const [row] = await g.db`insert into campaigns (code, company, role, notes, target)
      values (${code}, ${company}, ${role}, ${text(body?.notes, 400)}, ${target}) returning id, code`;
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
  const id = asUuid(body?.id);
  if (!id) return Response.json({ error: "Unknown application." }, { status: 400 });

  const patch: Record<string, string | null> = {};
  if (typeof body?.status === "string") {
    if (!STATUSES.includes(body.status)) {
      return Response.json({ error: "Unknown status." }, { status: 400 });
    }
    patch.status = body.status;
  }
  if ("notes" in (body ?? {})) patch.notes = text(body?.notes, 400);
  if ("follow_up_on" in (body ?? {})) {
    const day = text(body?.follow_up_on, 10);
    if (day && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)))) {
      return Response.json({ error: "That date isn't valid." }, { status: 400 });
    }
    patch.follow_up_on = day;
  }
  if ("target" in (body ?? {})) {
    if (!isTarget(body?.target)) {
      return Response.json({ error: "Pick a page from the list." }, { status: 400 });
    }
    patch.target = body.target;
  }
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
  const id = asUuid(req.nextUrl.searchParams.get("id"));
  if (!id) return Response.json({ error: "Unknown application." }, { status: 400 });
  try {
    await g.db`delete from campaigns where id = ${id}`;
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn't remove the application." }, { status: 500 });
  }
}
