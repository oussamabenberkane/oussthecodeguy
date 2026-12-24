// POST /api/admin/work/ai   Nothing is saved here: the answer goes back to be checked first.
//   {action: "tasks", project, brief}          → {tasks: [{title, minutes}]}
//   {action: "update", project, days, lang}    → {text}
//   {action: "translate", to, texts, lines}    → {texts, lines}
// Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard, readBody, text } from "@/lib/admin-api";
import { askModel, gatewayToken } from "@/lib/ai";
import { repoActivity } from "@/lib/github";
import { profile } from "@/lib/portfolio";
import { cleanLines, cleanTexts, isQuoteLang } from "@/lib/quote";
import { asUuid, rateLimiter } from "@/lib/request";
import { TZ } from "@/lib/timezone";
import { addDays, hours } from "@/lib/work";
import {
  applyTranslation,
  parseTasks,
  TASKS_PROMPT,
  tasksInput,
  textsToTranslate,
  translatePrompt,
  updateInput,
  updatePrompt,
} from "@/lib/work-ai";
import { findProject, projectTasks, sessions, today } from "@/lib/work-data";

export const runtime = "nodejs";
export const maxDuration = 60;

const bad = (error: string, status = 400) => Response.json({ error }, { status });
const wait = rateLimiter(60, 60 * 60_000);

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const { db } = g;
  const token = gatewayToken(req);
  if (!token) return bad("The AI isn't connected here.", 503);
  const body = (await readBody(req)) ?? {};
  const limited = () => (wait("owner") ? bad("That's 60 requests in an hour. Try again later.", 429) : null);

  /** Asks the model and reads its answer; a cut or unreadable one counts as a failure. */
  const ask = async <T>(instructions: string, input: string, maxTokens: number, read: (s: string) => T | null) => {
    try {
      const answer = await askModel(token, { instructions, input, maxTokens });
      const result = answer.cut ? null : read(answer.text);
      if (!result) throw new Error(answer.cut ? "answer was cut short" : "answer couldn't be read");
      return Response.json(result);
    } catch (err) {
      console.error("[work] AI failed:", err instanceof Error ? err.message : err);
      return bad("The AI couldn't do it this time. Nothing changed, so try again.", 502);
    }
  };

  if (body.action === "translate") {
    if (!isQuoteLang(body.to)) return bad("Pick a language.");
    const { to } = body;
    const from = to === "fr" ? "en" : "fr";
    const quote = { texts: cleanTexts(body.texts), lines: cleanLines(body.lines) };
    const source = textsToTranslate(quote, from);
    if (!Object.keys(source).length) return bad("There is nothing to translate yet.");
    return (
      limited() ??
      ask(translatePrompt(to), JSON.stringify(source), 6000, (answer) => applyTranslation(quote, from, to, answer))
    );
  }

  const id = asUuid(body.project);
  const project = id && (await findProject(db, id));
  if (!project) return bad("Unknown project.", 404);
  const tasks = await projectTasks(db, project.id);

  if (body.action === "tasks") {
    const brief = text(body.brief, 8000);
    if (!brief) return bad("Describe the work first.");
    return (
      limited() ??
      ask(TASKS_PROMPT, tasksInput(brief, project, tasks.map((t) => t.title)), 4000, (answer) => {
        const found = parseTasks(answer);
        return found.length ? { tasks: found } : null;
      })
    );
  }

  if (body.action === "update") {
    if (!isQuoteLang(body.lang)) return bad("Pick a language.");
    const days = body.days === 1 || body.days === 30 ? body.days : 7;
    const to = today();
    const from = addDays(to, 1 - days);
    const [log, done, repo] = await Promise.all([
      sessions(db, { from, to, project: project.id }),
      db<{ title: string }[]>`
        select title from work_tasks where project_id = ${project.id}
          and done_at >= (${from}::date::timestamp at time zone ${TZ}) order by done_at`,
      project.repo ? repoActivity(project.repo, `${from}T00:00:00Z`) : null,
    ]);
    const commits = repo?.ok ? repo.commits.map((c) => `${c.message} (${c.author})`) : [];
    if (!log.length && !done.length && !commits.length) return bad("Nothing is logged for that period yet.");
    const input = updateInput({
      project: project.name,
      period: from === to ? to : `${from} to ${to}`,
      time: hours(log.reduce((n, s) => n + s.seconds, 0)),
      done: done.map((t) => t.title),
      next: tasks.filter((t) => !t.done).slice(0, 5).map((t) => t.title),
      notes: log.flatMap((s) => s.note ?? []).slice(0, 30),
      commits,
    });
    return limited() ?? ask(updatePrompt(body.lang, profile.name), input, 2000, (answer) => (answer ? { text: answer } : null));
  }

  return bad("Unknown action.");
}
