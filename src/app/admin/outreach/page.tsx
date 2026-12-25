// /admin/outreach — the job-hunt desk: every application link with what happened
// to it, the companies you're watching for, and the visitors who engaged most.

import { visitorSlug } from "@/lib/slugs";
import { redirect } from "next/navigation";
import Link from "next/link";
import { isCmsAdmin } from "@/lib/cms-auth";
import { database } from "@/lib/database";
import { notOwner } from "@/lib/owner";
import { applicationLink } from "@/lib/link-target";
import { HOT_THRESHOLD, HOT_WINDOW_DAYS, loadSignals, scoreVisitor } from "@/lib/engagement";
import { LabelEditor } from "../controls";
import { Sheet, Views } from "../phone";
import AdminShell from "../shell";
import { Empty, Notice, Panel, Section, dayKey, fmtWhen } from "../ui";
import { ApplicationActions, NewApplication, NewWatch, RemoveButton } from "./controls";

export const dynamic = "force-dynamic";

const REPLIED = ["replied", "interview", "offer"];

interface AppRow {
  id: string;
  code: string;
  company: string;
  role: string | null;
  status: string;
  notes: string | null;
  target: string;
  follow_up_on: string | null;
  visits: number;
  visitors: number;
  last_visit: Date | null;
  cv: number;
  contact: number;
}

interface WatchRow {
  id: string;
  name: string;
  match: string;
  visits: number;
  last_visit: Date | null;
}

const iso = (d: Date | string | null) => (d ? new Date(d).toISOString() : null);

/** The four steps an application goes through, in order. */
function Rail({ app }: { app: AppRow }) {
  const steps = [
    { label: "Sent", done: app.status !== "planned" },
    { label: "Opened", done: app.visits > 0 },
    { label: "CV downloaded", done: app.cv > 0 },
    { label: "Replied", done: REPLIED.includes(app.status) },
  ];
  const reached = steps.filter((s) => s.done).length;
  return (
    <ol className="adm-rail" aria-label={`Progress: ${reached} of ${steps.length} steps`}>
      {steps.map((s) => (
        <li key={s.label} data-done={s.done}>
          <i aria-hidden="true" />
          <span>{s.label}</span>
          <span className="adm-sr">{s.done ? " (done)" : " (not yet)"}</span>
        </li>
      ))}
    </ol>
  );
}

export default async function OutreachPage() {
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

  let apps: AppRow[];
  let watch: WatchRow[];
  let hot;
  try {
    [apps, watch, hot] = await Promise.all([
      db<AppRow[]>`
        with hits as (
          select id, visitor_id, started_at, lower(ref_code) as code from sessions
          where ref_code is not null and not coalesce(is_bot,false)
            and ${notOwner(db, "sessions.visitor_id")}
        )
        select c.id, c.code, c.company, c.role, c.status, c.notes, c.target,
               c.follow_up_on::text as follow_up_on,
               count(h.id)::int as visits, count(distinct h.visitor_id)::int as visitors,
               max(h.started_at) as last_visit,
               (select count(*)::int from events e join hits h2 on h2.id = e.session_id
                 where h2.code = lower(c.code) and e.type = 'cv_download') as cv,
               (select count(*)::int from events e join hits h2 on h2.id = e.session_id
                 where h2.code = lower(c.code) and e.type = 'contact_click') as contact
        from campaigns c left join hits h on h.code = lower(c.code)
        group by c.id order by c.created_at desc`,
      db<WatchRow[]>`
        select w.id, w.name, w.match, count(s.id)::int as visits, max(s.started_at) as last_visit
        from watchlist w
        left join sessions s on s.started_at >= now() - interval '90 days' and not coalesce(s.is_bot,false)
          and position(lower(w.match) in lower(coalesce(s.org,''))) > 0
          and ${notOwner(db, "s.visitor_id")}
        group by w.id order by w.created_at desc`,
      loadSignals(db, HOT_WINDOW_DAYS).then((all) =>
        all
          .map(scoreVisitor)
          .filter((v) => v.score >= 3)
          .sort((a, b) => b.score - a.score || +new Date(b.lastSeen) - +new Date(a.lastSeen))
          .slice(0, 12),
      ),
    ]);
  } catch {
    return (
      <Notice title="Outreach needs a database update">
        <p>The tables for this page don&apos;t exist yet. Run this once, then reload:</p>
        <ul>
          <li>
            <code>node --env-file=.env.local scripts/apply-admin-migration.mjs</code>
          </li>
        </ul>
      </Notice>
    );
  }

  const today = dayKey(new Date());
  const opened = apps.filter((a) => a.visits > 0).length;
  const sent = apps.filter((a) => a.status !== "planned").length;

  return (
    <AdminShell active="outreach">
      <main className="adm-page">
        <header className="adm-head">
          <div>
            <h1>Outreach</h1>
            <p>
              Give each application its own link, then see who opened it, who downloaded your CV and
              who is worth a follow-up.
            </p>
          </div>
        </header>

        <Views
          label="Parts of the outreach"
          views={[
            {
              id: "applications",
              label: "Applications",
              content: (
                <>
                <Section
                  title="Applications"
                  intro={
                    apps.length
                      ? `${apps.length} link${apps.length === 1 ? "" : "s"}, ${sent} sent, ${opened} opened.`
                      : "One link per application shows exactly which one got attention."
                  }
                >
                  <Sheet title="New application link">
                    <Panel title="New application link" note="Creates a ?ref= link you can paste into an email">
                      <NewApplication />
                    </Panel>
                  </Sheet>

                  {apps.length === 0 ? (
                    <div className="adm-gap">
                      <Empty>
                        No applications yet. Create a link above, paste it into your application, then set
                        its status to Sent. Opens and CV downloads appear here on their own.
                      </Empty>
                    </div>
                  ) : (
                    <ul className="adm-apps">
                      {apps.map((a) => {
                        const link = applicationLink(a.target, a.code);
                        const due =
                          !!a.follow_up_on && a.follow_up_on <= today && !["closed", "offer"].includes(a.status);
                        const last = iso(a.last_visit);
                        return (
                          <li key={a.id} className="adm-app" data-opened={a.visits > 0}>
                            <div className="adm-app-top">
                              <div>
                                <h3>{a.company}</h3>
                                {a.role && <p>{a.role}</p>}
                                {due && (
                                  <span className="adm-pill" data-warn="">
                                    Follow up now
                                  </span>
                                )}
                              </div>
                              <code className="adm-link" dir="ltr" title={link}>
                                {a.target}?ref={a.code}
                              </code>
                            </div>
                            <Rail app={a} />
                            <dl className="adm-app-stats">
                              <div>
                                <dt>Opened</dt>
                                <dd className="num">
                                  {a.visits}
                                  <small>{a.visitors > 1 ? ` by ${a.visitors} people` : ""}</small>
                                </dd>
                              </div>
                              <div>
                                <dt>Last opened</dt>
                                <dd>{last ? fmtWhen(last) : "Not yet"}</dd>
                              </div>
                              <div>
                                <dt>CV downloads</dt>
                                <dd className="num">{a.cv}</dd>
                              </div>
                              <div>
                                <dt>Contact clicks</dt>
                                <dd className="num">{a.contact}</dd>
                              </div>
                            </dl>
                            <ApplicationActions
                              id={a.id}
                              status={a.status}
                              code={a.code}
                              target={a.target}
                              followUp={a.follow_up_on}
                              notes={a.notes}
                            />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Section>
                </>
              ),
            },
            {
              id: "watchlist",
              label: "Watchlist",
              content: (
                <>
                <Section
                  title="Company watchlist"
                  intro="Get an alert when someone browsing from one of these companies' networks visits."
                >
                  <div className="adm-grid" data-wide="">
                    <Sheet title="Watch a company">
                      <Panel title="Watch a company" note="Matched against the visitor's network name">
                        <NewWatch />
                      </Panel>
                    </Sheet>
                    <Panel title="Watching" note={`Visits in the last 90 days`}>
                      {watch.length === 0 ? (
                        <Empty>
                          Nobody on the list. Add a company you applied to. The keyword only needs to be
                          part of its network name, such as “stripe”.
                        </Empty>
                      ) : (
                        <ul className="adm-watch">
                          {watch.map((w) => {
                            const last = iso(w.last_visit);
                            return (
                              <li key={w.id}>
                                <div>
                                  <strong>{w.name}</strong>
                                  <small>
                                    keyword: <code>{w.match}</code>
                                  </small>
                                </div>
                                <div className="num">
                                  {w.visits > 0 ? (
                                    <>
                                      <b>{w.visits}</b> visit{w.visits === 1 ? "" : "s"}
                                      <small>last {last ? fmtWhen(last) : ""}</small>
                                    </>
                                  ) : (
                                    <small>No visits yet</small>
                                  )}
                                </div>
                                <RemoveButton url={`/api/admin/watchlist?id=${w.id}`} what="company" />
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </Panel>
                  </div>
                </Section>
                </>
              ),
            },
            {
              id: "visitors",
              label: "Visitors",
              content: (
                <>
                <Section
                  title="Most engaged visitors"
                  intro={`Scored from repeat visits, CV downloads, contact clicks, chat questions and time spent, over the last ${HOT_WINDOW_DAYS} days. ${HOT_THRESHOLD}+ is hot and triggers an alert.`}
                >
                  <Panel title="Ranked by engagement" note={`${hot.length} shown`}>
                    {hot.length === 0 ? (
                      <Empty>
                        No one has engaged enough to rank yet. A visitor appears here after a return visit,
                        a CV download or a chat question.
                      </Empty>
                    ) : (
                      <ol className="adm-hot">
                        {hot.map((v) => (
                          <li key={v.id} data-hot={v.score >= HOT_THRESHOLD}>
                            <div className="adm-hot-score" aria-label={`Score ${v.score}`}>
                              <strong className="num">{v.score}</strong>
                              <span className="adm-hot-bar" aria-hidden="true">
                                <i style={{ width: `${Math.min(100, (v.score / 12) * 100)}%` }} />
                                <b style={{ left: `${(HOT_THRESHOLD / 12) * 100}%` }} />
                              </span>
                            </div>
                            <div className="adm-hot-who">
                              <LabelEditor visitorId={v.id} initial={v.label} />
                              <small>
                                {[v.company, [v.city, v.country].filter(Boolean).join(", ")]
                                  .filter(Boolean)
                                  .join(" · ") || "Location unknown"}
                              </small>
                            </div>
                            <ul className="adm-hot-why">
                              {v.reasons.map((r) => (
                                <li key={r}>
                                  <span className="adm-pill">{r}</span>
                                </li>
                              ))}
                            </ul>
                            <time className="num">
                              <Link className="adm-text-link" href={`/admin/visitors/${visitorSlug(v.id)}`}>
                                {fmtWhen(v.lastSeen)}
                              </Link>
                            </time>
                          </li>
                        ))}
                      </ol>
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
