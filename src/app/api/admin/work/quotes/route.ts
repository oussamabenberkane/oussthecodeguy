// /api/admin/work/quotes   Admin-cookie gated.
// POST {from: "brief" | "tasks" | "blank", client, lang, rate, currency, brief?, project?} → {id, number}
// POST {action: "project", id} → {project, slug}   turns a quote's lines into a project's tasks
// PUT {…quote} save · DELETE ?id=

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { askModel, gatewayToken } from "@/lib/ai";
import {
  amount,
  cleanLines,
  cleanTexts,
  emptyText,
  isCurrency,
  isQuoteLang,
  linesFromTasks,
  pick,
  QUOTE_STATUSES,
  type QuoteLine,
} from "@/lib/quote";
import { createQuote, findQuote, quoteProfile } from "@/lib/quote-data";
import { asUuid, rateLimiter } from "@/lib/request";
import { addDays, asDay } from "@/lib/work";
import { parseQuote, QUOTE_PROMPT } from "@/lib/work-ai";
import { findProject, projectTasks, today } from "@/lib/work-data";

export const runtime = "nodejs";
export const maxDuration = 300;

const bad = (error: string, status = 400) => Response.json({ error }, { status });
const wait = rateLimiter(30, 60 * 60_000);

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = (await readBody(req)) ?? {};

  if (body.action === "project") {
    const id = asUuid(body.id);
    const quote = id && (await findQuote(g.db, id));
    if (!quote) return bad("Unknown devis.", 404);
    const tasks = quote.lines
      .map((l, n) => ({
        title: pick({ fr: l.fr, en: l.en }, quote.lang, "title"),
        // Only hours and days say how long the work takes.
        minutes: l.unit === "item" ? null : Math.round(l.qty * (l.unit === "day" ? 480 : 60)) || null,
        n: n + 1,
      }))
      .filter((t) => t.title);
    const project = await g.db.begin(async (tx) => {
      const [locked] = await tx<{ project_id: string | null }[]>`
        select project_id from work_quotes where id = ${quote.id} for update`;
      if (locked?.project_id) return null;
      const [row] = await tx<{ id: string; slug: string }[]>`
        insert into work_projects (name, kind, client, goal)
        values (${(pick(quote.texts, quote.lang, "title") || quote.client_name).slice(0, 80)}, 'client',
                ${quote.client_name}, ${pick(quote.texts, quote.lang, "intro").slice(0, 1000) || null}) returning id, slug`;
      await tx`
        insert into work_tasks (project_id, title, estimate_minutes, position)
        select ${row.id}, t.title, t.minutes, t.n
        from jsonb_to_recordset(${JSON.stringify(tasks)}::text::jsonb) as t(title text, minutes int, n int)`;
      await tx`update work_quotes set project_id = ${row.id} where id = ${quote.id}`;
      return row;
    });
    return project ? Response.json({ project: project.id, slug: project.slug }) : bad("This devis already has a project.", 409);
  }

  const client = text(body.client, 120);
  if (!client) return bad("Add the client's name.");
  if (!isQuoteLang(body.lang) || !isCurrency(body.currency)) return bad("Pick a language and a currency.");
  const { lang, currency } = body;
  const rate = amount(body.rate, 1_000_000);
  const defaults = await quoteProfile(g.db);

  let texts = { fr: emptyText(), en: emptyText() };
  let lines: QuoteLine[] = [];
  let projectId: string | null = null;

  if (body.from === "tasks") {
    const id = asUuid(body.project);
    const project = id && (await findProject(g.db, id));
    if (!project) return bad("Pick a project.");
    const open = (await projectTasks(g.db, project.id)).filter((t) => !t.done);
    if (!open.length) return bad("That project has no open tasks to quote.");
    projectId = project.id;
    texts[lang].title = project.name;
    lines = linesFromTasks(open, lang, rate);
  } else if (body.from === "brief") {
    const brief = text(body.brief, 8000);
    if (!brief) return bad("Paste the client's request first.");
    const token = gatewayToken(req);
    if (!token) return bad("The AI isn't connected here. Start from a project's tasks or an empty devis instead.", 503);
    if (wait("owner")) return bad("That's 30 devis in an hour. Try again later.", 429);
    try {
      const answer = await askModel(token, {
        instructions: QUOTE_PROMPT,
        input: `Brief:\n"""\n${brief}\n"""`,
        maxTokens: 6000,
      });
      const draft = answer.cut ? null : parseQuote(answer.text);
      if (!draft) throw new Error(answer.cut ? "answer was cut short" : "answer held no quote");
      texts = draft.texts;
      lines = draft.lines.map((l, i) => ({
        id: `line-${i}`,
        qty: l.hours,
        unit: "hour",
        price: rate,
        fr: l.fr,
        en: l.en,
      }));
    } catch (err) {
      console.error("[quotes] draft failed:", err instanceof Error ? err.message : err);
      return bad("The AI couldn't prepare it this time. Your text is unchanged, so try again.", 502);
    }
  } else if (body.from !== "blank") {
    return bad("Choose what to start from.");
  }

  const day = today();
  const made = await createQuote(g.db, {
    project_id: projectId,
    lang,
    client_name: client,
    client_details: text(body.client_details, 600),
    currency,
    tax_rate: defaults.tax_rate,
    deposit_percent: defaults.deposit_percent,
    issued_on: day,
    valid_until: defaults.valid_days ? addDays(day, defaults.valid_days) : null,
    texts: {
      fr: { ...texts.fr, terms: defaults.terms.fr },
      en: { ...texts.en, terms: defaults.terms.en },
    },
    lines,
  });
  return Response.json(made);
}

export async function PUT(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = (await readBody(req)) ?? {};
  const id = asUuid(body.id);
  if (!id) return bad("Unknown devis.");
  const client = text(body.client_name, 120);
  if (!client) return bad("Add the client's name.");
  const issued = asDay(body.issued_on);
  if (!issued) return bad("Pick the date of the devis.");
  const valid = asDay(body.valid_until);
  if (body.valid_until && !valid) return bad("That end date isn't valid.");
  if (!isQuoteLang(body.lang) || !isCurrency(body.currency)) return bad("Pick a language and a currency.");
  if (typeof body.status !== "string" || !Object.hasOwn(QUOTE_STATUSES, body.status)) return bad("Unknown status.");
  const [row] = await g.db`
    update work_quotes set
      client_name = ${client}, client_details = ${text(body.client_details, 600)},
      status = ${body.status}, lang = ${body.lang}, currency = ${body.currency},
      tax_rate = ${amount(body.tax_rate, 100)}, deposit_percent = ${Math.round(amount(body.deposit_percent, 100))},
      issued_on = ${issued}::date, valid_until = ${valid}::date,
      texts = ${JSON.stringify(cleanTexts(body.texts))}::text::jsonb,
      lines = ${JSON.stringify(cleanLines(body.lines))}::text::jsonb, updated_at = now()
    where id = ${id} returning id`;
  return row ? Response.json({ ok: true }) : bad("Unknown devis.", 404);
}

export async function DELETE(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const id = asUuid(req.nextUrl.searchParams.get("id"));
  if (!id) return bad("Unknown devis.");
  await g.db`delete from work_quotes where id = ${id}`;
  return Response.json({ ok: true });
}
