// PUT /api/admin/retention {on} — automatic deletion of old personal data.

import { revalidatePath } from "next/cache";
import { after, type NextRequest } from "next/server";
import { guard, readBody } from "@/lib/admin-api";
import { applyRetention, setAutoDelete } from "@/lib/retention";

export const runtime = "nodejs";

export async function PUT(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  if (typeof body?.on !== "boolean") {
    return Response.json({ error: "Unknown setting." }, { status: 400 });
  }
  try {
    await setAutoDelete(body.on);
    revalidatePath("/", "layout"); // the privacy page states this setting
    if (body.on) after(applyRetention);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn't save the setting." }, { status: 500 });
  }
}
