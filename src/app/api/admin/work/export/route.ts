// GET /api/admin/work/export?from=&to=&project=   the time sheet as CSV. Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard } from "@/lib/admin-api";
import { asDay } from "@/lib/work";
import { findProject, sessions } from "@/lib/work-data";

export const runtime = "nodejs";

/** A spreadsheet runs a cell that starts like a formula, so those get a quote mark in front. */
const cell = (v: string | number | null) => {
  let s = String(v ?? "");
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const query = req.nextUrl.searchParams;
  const from = asDay(query.get("from"));
  const to = asDay(query.get("to"));
  if (!from || !to || from > to) return Response.json({ error: "Pick a period." }, { status: 400 });
  const wanted = query.get("project");
  const project = wanted ? (await findProject(g.db, wanted))?.id : null;
  const rows = await sessions(g.db, { from, to, project }, 20_000);
  const csv = [
    ["Date", "Start", "End", "Hours", "Project", "Task", "Note"],
    ...rows.reverse().map((r) => [r.day, r.from, r.to, (r.seconds / 3600).toFixed(2), r.project, r.task, r.note]),
  ]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
  // The mark at the start tells Excel the file is UTF-8, so accents survive.
  return new Response(`\ufeff${csv}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="time-${from}-to-${to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
