import { isCmsAdmin } from "@/lib/cms-auth";
import { listEntries, restoreEntry, saveEntry, type CmsKind } from "@/lib/cms";
import { publishProblem } from "@/lib/site-content";
import type { NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  if (!(await isCmsAdmin())) return new Response(null, { status: 401 });
  try {
    const kind = req.nextUrl.searchParams.get("kind") as CmsKind | null;
    return Response.json(await listEntries(kind ?? undefined));
  } catch {
    return Response.json({ error: "Content unavailable." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  if (req.headers.get("origin") !== (process.env.SITE_ORIGIN || req.nextUrl.origin)) return new Response(null, { status: 403 });
  if (!(await isCmsAdmin())) return new Response(null, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || !["save", "publish", "restore"].includes(body.action) ||
      typeof body.id !== "string" || typeof body.updated_at !== "string" ||
      !body.data || typeof body.data !== "object" || Array.isArray(body.data)) {
    return Response.json({ error: "Invalid entry." }, { status: 400 });
  }
  if (body.action === "publish") {
    const problem = publishProblem(String(body.kind), body.data);
    if (problem) return Response.json({ error: problem }, { status: 400 });
  }
  try {
    const saved = body.action === "restore" ? await restoreEntry(body.id, body.updated_at) : await saveEntry(body.id, body.updated_at, body.data, body.action === "publish");
    return saved ? Response.json(saved) : Response.json({
      error: "This entry changed elsewhere. Copy your edits before reloading."
    }, { status: 409 });
  } catch {
    return Response.json({ error: "Save failed. Check your connection and try again." }, { status: 503 });
  }
}
