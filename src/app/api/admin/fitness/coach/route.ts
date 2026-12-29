// POST /api/admin/fitness/coach   reviews the last seven days and proposes a week.
// The review is kept; the programme only changes when the owner takes the week (PUT plan).
// Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard } from "@/lib/admin-api";
import { askModel, gatewayToken } from "@/lib/ai";
import { COACH_PROMPT, coachInput, parseReview } from "@/lib/fitness-ai";
import { loadFitness } from "@/lib/fitness-data";
import { rateLimiter } from "@/lib/request";

export const runtime = "nodejs";
export const maxDuration = 300;

const bad = (error: string, status: number) => Response.json({ error }, { status });
const wait = rateLimiter(20, 60 * 60_000);

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const token = gatewayToken(req);
  if (!token) return bad("The AI isn't connected here.", 503);
  if (wait("owner")) return bad("That's 20 reviews in an hour. Try again later.", 429);
  try {
    const answer = await askModel(token, { instructions: COACH_PROMPT, input: coachInput(await loadFitness(g.db)), maxTokens: 7000 });
    const review = answer.cut ? null : parseReview(answer.text);
    if (!review) throw new Error(answer.cut ? "answer was cut short" : "answer couldn't be used");
    await g.db`insert into fit_reviews (review) values (${JSON.stringify(review)}::text::jsonb)`;
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[fitness] coach failed:", err instanceof Error ? err.message : err);
    return bad("The coach couldn't answer this time. Nothing changed, so try again.", 502);
  }
}
