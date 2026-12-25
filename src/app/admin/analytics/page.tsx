// /admin/analytics — who's been visiting the portfolio.
//
// Server component: cookie gate → fetch raw rows from PostgreSQL → aggregate in
// JS (portfolio traffic is small; no SQL group-bys needed) → render. Data is
// always fresh (force-dynamic). Range and bot-visibility live in the URL
// (?days=7|30|90&bots=1) so the header tabs are plain links.

import { visitorSlug } from "@/lib/slugs";
import Link from "next/link";
import { redirect } from "next/navigation";
import { figures, projectTitle, referrerHost, sectionName } from "@/lib/admin-data";
import { isCmsAdmin } from "@/lib/cms-auth";
import { database } from "@/lib/database";
import { notOwner } from "@/lib/owner";
import { LabelEditor } from "../controls";
import { Views } from "../phone";
import AdminShell from "../shell";
import {
  Compare,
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
} from "../ui";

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

  const [sessionsQ, eventsQ] = await Promise.all([
    db<SessionRow[]>`select s.id,s.visitor_id,s.started_at,s.duration_ms::float8,s.country,s.city,
      s.org,s.isp,s.browser,s.os,s.device,s.referrer,s.ref_code,s.entry_mode,s.is_bot,
      case when v.id is not null then json_build_object('label',v.label,'company',v.company,'visit_count',v.visit_count) end as visitors
      from sessions s left join visitors v on v.id=s.visitor_id
      where started_at >= ${sinceIso} and ${notOwner(db, "s.visitor_id")} order by started_at desc limit 2000`,
    db<EventRow[]>`select session_id,type,payload,created_at from events
      where created_at >= ${sinceIso} and ${notOwner(db, "events.visitor_id")}
      order by created_at desc limit 5000`,
  ]);

  const dayKeys = Array.from({ length: days }, (_, i) =>
    dayKey(new Date(now - (days - 1 - i) * 86_400_000)),
  );

  return {
    allSessions: sessionsQ,
    allEvents: eventsQ,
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
  if (!(await isCmsAdmin())) redirect("/admin");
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

  const [{ allSessions, allEvents, dayKeys }, { now, before }] = await Promise.all([
    loadDashboard(db, days),
    figures(db, days, showBots),
  ]);
  const botIds = new Set(allSessions.filter((s) => s.is_bot).map((s) => s.id));
  const sessions = showBots ? allSessions : allSessions.filter((s) => !s.is_bot);
  const events = allEvents.filter(
    (e) => showBots || !e.session_id || !botIds.has(e.session_id),
  );

  // ── aggregates ──────────────────────────────────────────────────────────
  const byDay = new Map<string, number>();
  for (const s of sessions) {
    const k = dayKey(new Date(s.started_at));
    byDay.set(k, (byDay.get(k) ?? 0) + 1);
  }
  const dayBars = dayKeys.map((k) => ({ key: k, count: byDay.get(k) ?? 0 }));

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
    .map(projectTitle);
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

  const rangeHref = (d: number, bots: boolean) => `/admin/analytics?days=${d}${bots ? "&bots=1" : ""}`;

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

        <Views
          label="Parts of the analytics"
          views={[
            {
              id: "overview",
              label: "Overview",
              content: (
                <>
                {/* ── overview: the big number + chart, next to the key figures ── */}
                <div className="adm-overview">
                  <Panel title="Visits per day" note={`Last ${days} days`}>
                    <div className="adm-hero-num">
                      <strong>{now.visits}</strong>
                      <span>
                        visits from {now.visitors} unique {now.visitors === 1 ? "device" : "devices"}
                        <Compare now={now.visits} before={before?.visits} />
                      </span>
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

                  <Panel
                    title="Key figures"
                    note={before ? `Compared with the ${days} days before` : `Last ${days} days`}
                  >
                    <dl className="adm-figures">
                      <div>
                        <dt>
                          Time on site
                          <small>average, {now.timed} timed</small>
                        </dt>
                        <dd>
                          {fmtDuration(now.avgMs)}
                          <Compare now={now.avgMs} before={before?.avgMs} format={fmtDuration} />
                        </dd>
                      </div>
                      <div>
                        <dt>CV downloads</dt>
                        <dd>
                          {now.cv}
                          <Compare now={now.cv} before={before?.cv} />
                        </dd>
                      </div>
                      <div>
                        <dt>Contact clicks</dt>
                        <dd>
                          {now.contact}
                          <Compare now={now.contact} before={before?.contact} />
                        </dd>
                      </div>
                      <div>
                        <dt>Ask Ouss questions</dt>
                        <dd>
                          {now.questions}
                          <Compare now={now.questions} before={before?.questions} />
                        </dd>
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
                </>
              ),
            },
            {
              id: "traffic",
              label: "Traffic",
              content: (
                <>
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
                </>
              ),
            },
            {
              id: "audience",
              label: "Audience",
              content: (
                <>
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
                </>
              ),
            },
            {
              id: "behaviour",
              label: "Behaviour",
              content: (
                <>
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
                </>
              ),
            },
            {
              id: "visits",
              label: "Visits",
              content: (
                <>
                <Section title="Recent visits" intro="Open a date to see everything that visitor did. Click a label to name them.">
                  <Panel title="Latest 25 sessions" note={`${sessions.length} in range`}>
                    {sessions.length === 0 ? (
                      <Empty>No visits in this range yet.</Empty>
                    ) : (
                      <div className="adm-table-wrap">
                        <table className="adm-table adm-visit-table">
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
                                  <td className="num">
                                    <Link className="adm-text-link" href={`/admin/visitors/${visitorSlug(s.visitor_id)}`}>
                                      {fmtWhen(s.started_at)}
                                    </Link>
                                  </td>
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
                </>
              ),
            },
          ]}
        />
      </main>
    </AdminShell>
  );
}
