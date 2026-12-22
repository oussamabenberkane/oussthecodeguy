// "Hot visitor" scoring — shared by the admin's Outreach page and the alert
// trigger in /api/track, so both always agree on who counts as engaged.
//
// Pure functions plus one SQL loader that takes the db handle as an argument.

import type { database } from "./database";
import { notOwner } from "./owner";

export const HOT_THRESHOLD = 6;
export const HOT_WINDOW_DAYS = 30;

export interface VisitorSignals {
  id: string;
  label: string | null;
  company: string | null;
  visits: number;
  sessions: number;
  cv: number;
  contact: number;
  chats: number;
  sections: number;
  longestMs: number;
  lastSeen: string;
  country: string | null;
  city: string | null;
}

export interface Scored extends VisitorSignals {
  score: number;
  reasons: string[];
}

export function scoreVisitor(s: VisitorSignals): Scored {
  let score = 0;
  const reasons: string[] = [];
  if (s.visits >= 3) {
    score += 3;
    reasons.push(`${s.visits} visits`);
  } else if (s.visits === 2) {
    score += 2;
    reasons.push("Came back");
  }
  if (s.cv > 0) {
    score += 4;
    reasons.push("Downloaded CV");
  }
  if (s.contact > 0) {
    score += 3;
    reasons.push("Clicked contact");
  }
  if (s.chats > 0) {
    score += Math.min(3, s.chats);
    reasons.push(`Asked ${s.chats} question${s.chats === 1 ? "" : "s"}`);
  }
  if (s.sections >= 4) {
    score += 1;
    reasons.push(`Viewed ${s.sections} sections`);
  }
  if (s.longestMs >= 300_000) {
    score += 2;
    reasons.push("Stayed 5+ min");
  } else if (s.longestMs >= 120_000) {
    score += 1;
    reasons.push("Stayed 2+ min");
  }
  return { ...s, score, reasons };
}

type Db = NonNullable<ReturnType<typeof database>>;

interface SignalRow {
  id: string;
  label: string | null;
  company: string | null;
  visits: number;
  sessions: number;
  cv: number;
  contact: number;
  chats: number;
  sections: number;
  longest: number;
  last_seen: Date | string;
  country: string | null;
  city: string | null;
}

/** Engagement signals per visitor over the last `days` days (non-bot sessions only). */
export async function loadSignals(
  db: Db,
  days: number,
  visitorId?: string,
): Promise<VisitorSignals[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const only = visitorId ? db`and visitor_id = ${visitorId}` : db``;
  const rows = await db<SignalRow[]>`
    with se as (
      select visitor_id, count(*)::int as sessions, coalesce(max(duration_ms),0)::float8 as longest,
             max(started_at) as last_seen
      from sessions
      where started_at >= ${since} and not coalesce(is_bot,false) and visitor_id is not null ${only}
        and ${notOwner(db, "sessions.visitor_id")}
      group by visitor_id
    ), ev as (
      select visitor_id,
             (count(*) filter (where type='cv_download'))::int as cv,
             (count(*) filter (where type='contact_click'))::int as contact,
             (count(distinct payload->>'section') filter (where type='section_view'))::int as sections
      from events
      where created_at >= ${since} and visitor_id is not null ${only}
      group by visitor_id
    ), ch as (
      select visitor_id, count(*)::int as chats
      from chat_logs
      where created_at >= ${since} and status is distinct from 'error' and visitor_id is not null ${only}
      group by visitor_id
    )
    select v.id, v.label, v.company, v.visit_count::int as visits, se.sessions, se.longest, se.last_seen,
           coalesce(ev.cv,0) as cv, coalesce(ev.contact,0) as contact, coalesce(ev.sections,0) as sections,
           coalesce(ch.chats,0) as chats, v.last_country as country, v.last_city as city
    from se
    join visitors v on v.id = se.visitor_id
    left join ev on ev.visitor_id = se.visitor_id
    left join ch on ch.visitor_id = se.visitor_id`;
  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    company: r.company,
    visits: r.visits,
    sessions: r.sessions,
    cv: r.cv,
    contact: r.contact,
    chats: r.chats,
    sections: r.sections,
    longestMs: r.longest,
    lastSeen: new Date(r.last_seen).toISOString(),
    country: r.country,
    city: r.city,
  }));
}
