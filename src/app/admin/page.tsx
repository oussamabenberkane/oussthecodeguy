// /admin — who's been visiting the portfolio.
//
// Server component: cookie gate → fetch raw rows from PostgreSQL → aggregate in
// JS (portfolio traffic is small; no SQL group-bys needed) → render. Data is
// always fresh (force-dynamic). Range and bot-visibility live in the URL
// (?days=7|30|90&bots=1) so the header tabs are plain links.

import Link from "next/link";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminCookie } from "@/lib/admin-auth";
import { database } from "@/lib/database";
import { notOwner } from "@/lib/owner";
import { projectSlug } from "@/lib/case-studies";
import { projects } from "@/lib/portfolio";
import { LabelEditor } from "./controls";
import AdminShell from "./shell";
import {
  DailyBars,
  Empty,
  Funnel,
  MeterList,
  Notice,
  Panel,
  Section,
  dayKey,
  fmtDuration,
  fmtWhen,
} from "./ui";

export const dynamic = "force-dynamic";

// ─────────────────────────────────────────────────────────────────────────────
// Row types (shape of the PostgreSQL selects below)
// ─────────────────────────────────────────────────────────────────────────────

interface SessionRow {
  id: string;
  visitor_id: string;
  started_at: string;
  duration_ms: number | null;
  country: string | null;
  city: string | null;
  org: string | null;
  isp: string | null;
  browser: string | null;
  os: string | null;
  device: string | null;
  referrer: string | null;
  ref_code: string | null;
  entry_mode: string | null;
  is_bot: boolean;
  visitors: { label: string | null; company: string | null; visit_count: number } | null;
}

interface EventRow {
  session_id: string | null;
  type: string;
  payload: Record<string, unknown> | null;
  created_at: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Aggregation helpers
// ─────────────────────────────────────────────────────────────────────────────

function topN(values: (string | null | undefined)[], n = 8) {
  const counts = new Map<string, number>();
  for (const v of values) {
    if (!v) continue;
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, n);
}

/** "page/work" → "Work"; the older paper view's "paper/works" → "Works (paper view)". */
function sectionName(raw: string): string {
  const [view, name] = raw.includes("/") ? raw.split("/") : ["page", raw];
  const label = (name || view).replace(/^./, (c) => c.toUpperCase());
  return view === "page" ? label : `${label} (${view} view)`;
}

const PROJECT_TITLES = new Map(projects.map((p) => [projectSlug(p.title), p.title]));

function referrerHost(referrer: string | null): string | null {
  if (!referrer) return "(direct)";
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    if (host.includes("oussamabenberkane.com")) return null; // self-navigation
    return host;
  } catch {
    return referrer.slice(0, 60);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Data loading (module-level: server components must stay pure — no Date.now()
// in render; force-dynamic means this runs fresh per request anyway)
// ─────────────────────────────────────────────────────────────────────────────

async function loadDashboard(
  db: NonNullable<ReturnType<typeof database>>,
  days: number,
) {
  const now = Date.now();
  const sinceIso = new Date(now - days * 86_400_000).toISOString();

  const [sessionsQ, eventsQ, chatQ] = await Promise.all([
    db<SessionRow[]>`select s.id,s.visitor_id,s.started_at,s.duration_ms::float8,s.country,s.city,
      s.org,s.isp,s.browser,s.os,s.device,s.referrer,s.ref_code,s.entry_mode,s.is_bot,
      case when v.id is not null then json_build_object('label',v.label,'company',v.company,'visit_count',v.visit_count) end as visitors
      from sessions s left join visitors v on v.id=s.visitor_id
      where started_at >= ${sinceIso} and ${notOwner(db, "s.visitor_id")} order by started_at desc limit 2000`,
    db<EventRow[]>`select session_id,type,payload,created_at from events
      where created_at >= ${sinceIso} and ${notOwner(db, "events.visitor_id")}
      order by created_at desc limit 5000`,
    db<{ n: number }[]>`select count(*)::int as n from chat_logs
      where created_at >= ${sinceIso} and status is distinct from 'error'
      and ${notOwner(db, "chat_logs.visitor_id")}`,
  ]);

  const dayKeys = Array.from({ length: days }, (_, i) =>
    dayKey(new Date(now - (days - 1 - i) * 86_400_000)),
  );

  return {
    allSessions: sessionsQ,
    allEvents: eventsQ,
    chatCount: chatQ[0]?.n ?? 0,
    dayKeys,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const store = await cookies();
  if (!verifyAdminCookie(store.get(ADMIN_COOKIE)?.value)) {
    return (
      <main className="adm-center">
        <section className="adm-detour">
          <span aria-hidden="true">ಠ_ಠ</span>
          <h1>What the hell are you doing here?</h1>
          <p>You typed <code>/admin</code> and thought you were pretty smart, huh?</p>
          <Link href="/">Let’s pretend this never happened ↩</Link>
        </section>
      </main>
    );
  }

  const db = database();
  if (!db) {
    return (
      <Notice title="No database connected">
        <p>
          Set <code>DATABASE_URL</code> in the server environment, then restart the server.
        </p>
      </Notice>
    );
  }

  const sp = await searchParams;
  const days = [7, 30, 90].includes(Number(sp.days)) ? Number(sp.days) : 30;
  const showBots = sp.bots === "1";

  const { allSessions, allEvents, chatCount, dayKeys } = await loadDashboard(db, days);
  const botIds = new Set(allSessions.filter((s) => s.is_bot).map((s) => s.id));
  const sessions = showBots ? allSessions : allSessions.filter((s) => !s.is_bot);
  const events = allEvents.filter(
    (e) => showBots || !e.session_id || !botIds.has(e.session_id),
  );

  // ── aggregates ──────────────────────────────────────────────────────────
  const uniqueVisitors = new Set(sessions.map((s) => s.visitor_id)).size;
  const durations = sessions.map((s) => s.duration_ms).filter((d): d is number => !!d && d > 0);
  const avgDuration = durations.length
    ? durations.reduce((a, b) => a + b, 0) / durations.length
    : 0;

  const byDay = new Map<string, number>();
  for (const s of sessions) {
    const k = dayKey(new Date(s.started_at));
    byDay.set(k, (byDay.get(k) ?? 0) + 1);
  }
  const dayBars = dayKeys.map((k) => ({ key: k, count: byDay.get(k) ?? 0 }));

  const evCount = (type: string) => events.filter((e) => e.type === type).length;
  const eventsBySession = new Map<string, number>();
  for (const e of events) {
    if (e.session_id) eventsBySession.set(e.session_id, (eventsBySession.get(e.session_id) ?? 0) + 1);
  }

  // Funnel: a visit counts at a stage if it got at least that far.
  const sectionOf = (e: EventRow) =>
    typeof e.payload?.section === "string" ? e.payload.section.replace(/^page\//, "") : "";
  const depth = new Map<string, number>();
  const reach = (sid: string | null, level: number) => {
    if (sid && level > (depth.get(sid) ?? 0)) depth.set(sid, level);
  };
  for (const e of events) {
    if (e.type === "section_view") {
      const sec = sectionOf(e);
      if (sec === "work") reach(e.session_id, 1);
      else if (sec === "skills" || sec === "journey" || sec === "about") reach(e.session_id, 2);
      else if (sec === "contact") reach(e.session_id, 3);
    } else if (e.type === "project_view") {
      reach(e.session_id, 1);
    } else if (e.type === "cv_download" || e.type === "contact_click") {
      reach(e.session_id, 4);
    }
  }
  const funnelLabels = [
    "Visited",
    "Opened Work",
    "Read Skills, Journey or About",
    "Reached Contact",
    "Downloaded CV or reached out",
  ];
  const funnel = funnelLabels.map((label, level) => ({
    label,
    count: sessions.filter((s) => (depth.get(s.id) ?? 0) >= level).length,
  }));

  const referrers = topN(sessions.map((s) => referrerHost(s.referrer)));
  const countries = topN(sessions.map((s) => s.country && `${s.country}${s.city ? ` · ${s.city}` : ""}`));
  const campaigns = topN(sessions.map((s) => s.ref_code));
  const companies = topN(sessions.map((s) => (s.org && s.org !== s.isp ? s.org : null)));
  const sections = topN(
    events
      .filter((e) => e.type === "section_view")
      .map((e) => (typeof e.payload?.section === "string" ? sectionName(e.payload.section) : null)),
  );
  const projectViews = events
    .filter((e) => e.type === "project_view")
    .map((e) => String(e.payload?.slug ?? ""))
    .map((slug) => PROJECT_TITLES.get(slug) ?? slug);
  const topProjects = topN(projectViews, 10);
  const shellCmds = topN(
    events
      .filter((e) => e.type === "shell_command")
      .map((e) => (typeof e.payload?.cmd === "string" ? `$ ${e.payload.cmd}` : null)),
    6,
  );
  const devices = topN(sessions.map((s) => s.device));
  const browsers = topN(sessions.map((s) => s.browser), 5);
  const modes = topN(sessions.map((s) => s.entry_mode && `entered in ${s.entry_mode}`), 2);

  const rangeHref = (d: number, bots: boolean) => `/admin?days=${d}${bots ? "&bots=1" : ""}`;

  return (
    <AdminShell active="analytics">
      <main className="adm-page">
        <header className="adm-head">
          <div>
            <h1>Analytics</h1>
            <p>
              Who visited the portfolio over the last {days} days, where they came from and what
              they looked at.
            </p>
          </div>
          <div className="adm-controls">
            <nav className="adm-seg" aria-label="Date range">
              {[7, 30, 90].map((d) => (
                <Link
                  key={d}
                  href={rangeHref(d, showBots)}
                  aria-current={days === d ? "true" : undefined}
                >
                  {d}d
                </Link>
              ))}
            </nav>
            <Link
              href={rangeHref(days, !showBots)}
              className="adm-toggle"
              data-on={showBots}
              title="Crawler and bot sessions are hidden by default"
            >
              <i aria-hidden="true" />
              Include bots
            </Link>
          </div>
        </header>

        {/* ── overview: the big number + chart, next to the key figures ── */}
        <div className="adm-overview">
          <Panel title="Visits per day" note={`Last ${days} days`}>
            <div className="adm-hero-num">
              <strong>{sessions.length}</strong>
              <span>visits from {uniqueVisitors} unique {uniqueVisitors === 1 ? "device" : "devices"}</span>
            </div>
            {sessions.length === 0 ? (
              <Empty>
                No visits recorded yet. The tracker only runs on the deployed site, not on
                localhost.
              </Empty>
            ) : (
              <DailyBars days={dayBars} />
            )}
          </Panel>

          <Panel title="Key figures" note={`Last ${days} days`}>
            <dl className="adm-figures">
              <div>
                <dt>
                  Time on site
                  <small>average, {durations.length} timed</small>
                </dt>
                <dd>{fmtDuration(avgDuration)}</dd>
              </div>
              <div>
                <dt>CV downloads</dt>
                <dd>{evCount("cv_download")}</dd>
              </div>
              <div>
                <dt>Contact clicks</dt>
                <dd>{evCount("contact_click")}</dd>
              </div>
              <div>
                <dt>
                  Ask Ouss questions
                  <small>asked in this range</small>
                </dt>
                <dd>{chatCount}</dd>
              </div>
            </dl>
          </Panel>
        </div>

        <Section
          title="How far visitors get"
          intro="A visit counts at a step if it got at least that far."
        >
          <Panel title="From landing to action" note={`Last ${days} days`}>
            {sessions.length === 0 ? (
              <Empty>No visits in this range yet.</Empty>
            ) : (
              <Funnel stages={funnel} />
            )}
          </Panel>
        </Section>

        <Section title="Traffic" intro="How people found the site.">
          <div className="adm-grid">
            <Panel title="Where visitors come from">
              <MeterList items={referrers} total={sessions.length} />
            </Panel>
            <Panel title="Campaign links" note={<Link href="/admin/outreach">Manage in Outreach</Link>}>
              <MeterList
                items={campaigns}
                total={sessions.length}
                empty="No tagged visits yet. Share links like oussamabenberkane.com/?ref=acme-application to see which application a visit came from."
              />
            </Panel>
            <Panel title="Company networks" note="Office networks only">
              <MeterList
                items={companies}
                total={sessions.length}
                empty="No company networks identified in this range."
              />
            </Panel>
          </div>
        </Section>

        <Section title="Audience" intro="Where visitors are and what they use.">
          <div className="adm-grid">
            <Panel title="Locations">
              <MeterList items={countries} total={sessions.length} />
            </Panel>
            <Panel title="Devices">
              <MeterList items={devices} total={sessions.length} />
            </Panel>
            <Panel title="Browsers">
              <MeterList items={browsers} total={sessions.length} />
            </Panel>
          </div>
        </Section>

        <Section title="Behaviour" intro="What visitors did once they arrived.">
          <div className="adm-grid">
            <Panel title="Sections viewed">
              <MeterList items={sections} total={events.length} />
            </Panel>
            <Panel title="Projects opened" note="Case-study pages">
              <MeterList
                items={topProjects}
                total={projectViews.length}
                empty="No case study opened in this range yet."
              />
            </Panel>
            {modes.length > 0 && (
              <Panel title="Entry mode">
                <MeterList items={modes} total={sessions.length} />
              </Panel>
            )}
            {shellCmds.length > 0 && (
              <Panel title="Commands typed" note="In the terminal view">
                <MeterList items={shellCmds} total={events.length} />
              </Panel>
            )}
          </div>
        </Section>

        <Section title="Recent visits" intro="Click a label to name a visitor. It sticks across visits.">
          <Panel title="Latest 25 sessions" note={`${sessions.length} in range`}>
            {sessions.length === 0 ? (
              <Empty>No visits in this range yet.</Empty>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th scope="col">When</th>
                      <th scope="col">Visitor</th>
                      <th scope="col">Where from</th>
                      <th scope="col">Device</th>
                      <th scope="col">Source</th>
                      <th scope="col">Time</th>
                      <th scope="col">Events</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.slice(0, 25).map((s) => {
                      const company = s.org && s.org !== s.isp;
                      const place = [s.city, s.country].filter(Boolean).join(", ");
                      const events = eventsBySession.get(s.id) ?? 0;
                      return (
                        <tr key={s.id}>
                          <td className="num">{fmtWhen(s.started_at)}</td>
                          <td>
                            <div className="who">
                              <LabelEditor
                                visitorId={s.visitor_id}
                                initial={s.visitors?.label ?? null}
                              />
                              {(s.visitors?.visit_count ?? 1) > 1 && (
                                <span className="adm-pill" title="Visits from this device">
                                  ×{s.visitors?.visit_count}
                                </span>
                              )}
                              {s.is_bot && (
                                <span className="adm-pill" data-warn="">
                                  bot
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="two" title={s.org ?? s.isp ?? ""}>
                            <b>{place || "Unknown"}</b>
                            <small className={company ? "hl" : undefined}>
                              {s.org ?? s.isp ?? "Network unknown"}
                            </small>
                          </td>
                          <td className="two">
                            <b>{s.device ?? "Unknown"}</b>
                            <small>
                              {[s.browser, s.os].filter(Boolean).join(" · ") || "—"}
                            </small>
                          </td>
                          <td className={s.ref_code ? "hl" : undefined}>
                            {s.ref_code ?? referrerHost(s.referrer) ?? "(direct)"}
                          </td>
                          <td className="num" data-zero={!s.duration_ms || undefined}>
                            {fmtDuration(s.duration_ms)}
                          </td>
                          <td className="num" data-zero={events === 0 || undefined}>
                            {events}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </Section>
      </main>
    </AdminShell>
  );
}
