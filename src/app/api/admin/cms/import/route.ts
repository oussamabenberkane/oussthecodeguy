import { isCmsAdmin } from "@/lib/cms-auth";
import { missingEntries, requireCms } from "@/lib/cms";

/** Adds a draft for every built-in entry that isn't in the editor yet. Existing entries are left alone. */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== (process.env.SITE_ORIGIN || new URL(req.url).origin)) return new Response(null, { status: 403 });
  if (!(await isCmsAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  try {
    const db = requireCms();
    const missing = await missingEntries();
    if (missing.length) await db`insert into cms_entries ${db(missing)} on conflict (source_key) do nothing`;
    return Response.json({ imported: missing.length });
  } catch {
    return Response.json({ error: "Import failed. Check the CMS migration." }, { status: 503 });
  }
}
