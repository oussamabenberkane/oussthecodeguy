// /api/admin/work/projects
// POST {name, kind} or {slug} (from the portfolio) → {id, slug} · PATCH {id, …fields} · DELETE ?id=
// Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { asUuid } from "@/lib/request";
import { siteContent } from "@/lib/site-content";
import { asDay, KINDS, parseRepo, STATUSES, type ProjectLink } from "@/lib/work";

export const runtime = "nodejs";

const bad = (error: string, status = 400) => Response.json({ error }, { status });

const isWebLink = (href: string) => {
  try {
    return ["http:", "https:"].includes(new URL(href).protocol);
  } catch {
    return false;
  }
};

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);

  const slug = text(body?.slug, 80);
  if (slug) {
    const project = (await siteContent()).projects.find((p) => p.slug === slug);
    if (!project) return bad("That project isn't in the portfolio.", 404);
    const links = project.href && isWebLink(project.href) ? [{ label: "Live site", href: project.href }] : [];
    const [row] = await g.db`
      insert into work_projects (name, kind, goal, links, portfolio_slug)
      values (${project.title}, 'product', ${project.summary}, ${JSON.stringify(links)}::text::jsonb, ${slug})
      on conflict (portfolio_slug) do nothing returning id, slug`;
    return row ? Response.json(row) : bad("That project is already here.", 409);
  }

  const name = text(body?.name, 80);
  if (!name) return bad("Give the project a name.");
  const kind = body?.kind ?? "product";
  if (typeof kind !== "string" || !Object.hasOwn(KINDS, kind)) return bad("Pick a type from the list.");
  const [row] = await g.db`insert into work_projects (name, kind) values (${name}, ${kind}) returning id, slug`;
  return Response.json(row);
}

export async function PATCH(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = (await readBody(req)) ?? {};
  const id = asUuid(body.id);
  if (!id) return bad("Unknown project.");

  const patch: Record<string, unknown> = {};
  if ("name" in body) {
    const name = text(body.name, 80);
    if (!name) return bad("Give the project a name.");
    patch.name = name;
  }
  if ("kind" in body) {
    if (typeof body.kind !== "string" || !Object.hasOwn(KINDS, body.kind)) return bad("Pick a type from the list.");
    patch.kind = body.kind;
  }
  if ("status" in body) {
    if (typeof body.status !== "string" || !Object.hasOwn(STATUSES, body.status)) return bad("Unknown status.");
    patch.status = body.status;
  }
  if ("goal" in body) patch.goal = text(body.goal, 1000);
  if ("client" in body) patch.client = text(body.client, 120);
  if ("notes" in body) patch.notes = typeof body.notes === "string" ? body.notes.slice(0, 50_000) || null : null;
  if ("due_on" in body) {
    patch.due_on = asDay(body.due_on);
    if (body.due_on && !patch.due_on) return bad("That date isn't valid.");
  }
  if ("weekly_minutes" in body) {
    const minutes = body.weekly_minutes;
    if (minutes !== null && !(Number.isInteger(minutes) && Number(minutes) > 0 && Number(minutes) <= 10_080)) {
      return bad("Write the weekly goal in hours, such as 10h.");
    }
    patch.weekly_minutes = minutes as number | null;
  }
  if ("repo" in body) {
    const raw = text(body.repo, 200);
    patch.repo = raw && parseRepo(raw);
    if (raw && !patch.repo) return bad("Write the repository as owner/name, or paste its GitHub address.");
  }

  if (Array.isArray(body.links)) {
    const links: ProjectLink[] = [];
    for (const raw of body.links.slice(0, 20) as Record<string, unknown>[]) {
      const typed = text(raw?.href, 500);
      if (!typed) continue;
      const href = /^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`;
      if (!isWebLink(href)) return bad(`"${typed}" isn't a web address.`);
      links.push({ href, label: text(raw?.label, 60) ?? new URL(href).hostname.replace(/^www\./, "") });
    }
    patch.links = links;
  }
  if (Object.keys(patch).length === 0) return Response.json({ ok: true });

  const [row] = await g.db`
    update work_projects set ${g.db({ ...patch, updated_at: new Date() })} where id = ${id} returning id`;
  return row ? Response.json({ ok: true }) : bad("Unknown project.", 404);
}

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = asUuid(req.nextUrl.searchParams.get("id"));
  if (!id) return bad("Unknown project.");
  await g.db`delete from work_projects where id = ${id}`;
  return Response.json({ ok: true });
}
