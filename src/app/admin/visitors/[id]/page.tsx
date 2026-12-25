// /admin/visitors/<slug> — one visitor's whole story: every visit, what they
// opened, what they asked and wrote.

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { projectTitle, referrerHost, sectionName } from "@/lib/admin-data";
import { isCmsAdmin } from "@/lib/cms-auth";
import { database } from "@/lib/database";
import { HOT_WINDOW_DAYS, loadSignals, scoreVisitor } from "@/lib/engagement";
import { visitorRange, visitorSlug } from "@/lib/slugs";
import { LabelEditor } from "../../controls";
import { More } from "../../phone";
import AdminShell from "../../shell";
import { Empty, Notice, Panel, Section, fmtDuration, fmtWhen } from "../../ui";
import { DeleteVisitor } from "./controls";

export const dynamic = "force-dynamic";

const VISITS = 50;

interface VisitorRow {
  id: string;
  label: string | null;
  company: string | null;
  visit_count: number;
  first_seen: Date;
  last_seen: Date;
  last_city: string | null;
  last_country: string | null;
}
interface SessionRow {
  id: string;
  started_at: Date;
  duration_ms: number | null;
  city: string | null;
  country: string | null;
  org: string | null;
  isp: string | null;
  device: string | null;
  browser: string | null;
  os: string | null;
  referrer: string | null;
  ref_code: string | null;
  landing_path: string | null;
  is_bot: boolean | null;
}
interface EventRow {
  session_id: string | null;
  type: string;
  payload: Record<string, unknown> | null;
  created_at: Date;
}
interface ChatRow {
  id: string;
  session_id: string | null;
  question: string;
  status: string | null;
  created_at: Date;
}
interface MessageRow {
  id: string;
  session_id: string | null;
  message: string;
  created_at: Date;
}

const when = (d: Date) => fmtWhen(new Date(d).toISOString());
const field = (e: EventRow, key: string) => {
  const v = e.payload?.[key];
  return typeof v === "string" ? v : "";
};

/** One line of a visit, or null for events summarised elsewhere. */
function describe(e: EventRow): ReactNode {
  switch (e.type) {
    case "project_view":
      return `Opened ${projectTitle(field(e, "slug"))}`;
    case "hero_card":
      return `Used the ${field(e, "section")} card in the hero`;
    case "cv_download":
      return `Downloaded the CV${field(e, "lang") ? ` (${field(e, "lang").toUpperCase()})` : ""}`;
    case "contact_click":
      return field(e, "channel") === "message" ? null : `Clicked contact: ${field(e, "channel") || "email"}`;
    case "outbound_click":
      return `Left for ${field(e, "host") || "another site"}`;
    case "shell_command":
      return `Typed ${field(e, "cmd")}`;
    default:
      return null;
  }
}

export default async function VisitorPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isCmsAdmin())) redirect("/admin");
  const ref = (await params).id;
  const range = visitorRange(ref);
  if (!range) notFound();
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

  const [found] = await db<{ id: string; label: string | null; company: string | null }[]>`
    select id, label, company from visitors where id between ${range[0]}::uuid and ${range[1]}::uuid
    order by last_seen desc limit 1`;
  if (found) {
    const slug = visitorSlug(found.id, found.label || found.company);
    if (ref !== slug) redirect(`/admin/visitors/${slug}`);
  }
  // Nothing matches it: the queries come back empty and the page says so.
  const id = found?.id ?? range[0];

  const [[visitor], sessions, events, chats, messages, [signals]] = await Promise.all([
    db<VisitorRow[]>`select id, label, company, visit_count::int as visit_count, first_seen, last_seen,
      last_city, last_country from visitors where id = ${id}`,
    db<SessionRow[]>`select id, started_at, duration_ms::float8 as duration_ms, city, country, org, isp,
      device, browser, os, referrer, ref_code, landing_path, is_bot
      from sessions where visitor_id = ${id} order by started_at desc limit ${VISITS}`,
    db<EventRow[]>`select session_id, type, payload, created_at from events
      where visitor_id = ${id} order by created_at limit 2000`,
    db<ChatRow[]>`select id::text as id, session_id, question, status, created_at from chat_logs
      where visitor_id = ${id} order by created_at limit 500`,
    db<MessageRow[]>`select id::text as id, session_id, message, created_at from contact_messages
      where visitor_id = ${id} order by created_at`.catch(() => []),
    loadSignals(db, HOT_WINDOW_DAYS, id),
  ]);
  if (!visitor) {
    return (
      <AdminShell>
        <main className="adm-page">
          <header className="adm-head">
            <div>
              <h1>Visitor not found</h1>
              <p>
                There is nothing stored about this visitor. Go back to{" "}
                <Link className="adm-text-link" href="/admin/analytics">
                  Analytics
                </Link>
                .
              </p>
            </div>
          </header>
        </main>
      </AdminShell>
    );
  }

  const scored = signals ? scoreVisitor(signals) : null;
  const place = [visitor.last_city, visitor.last_country].filter(Boolean).join(", ");
  const known = new Set(sessions.map((s) => s.id));

  const timeline = (own: (sid: string | null) => boolean) =>
    [
      ...events
        .filter((e) => own(e.session_id))
        .map((e, i) => ({ key: `e${i}`, at: e.created_at, what: describe(e) })),
      ...chats
        .filter((c) => own(c.session_id))
        .map((c) => ({
          key: `c${c.id}`,
          at: c.created_at,
          what: (
            <>
              Asked “<bdi>{c.question}</bdi>”{c.status === "error" && " and got no answer"}
            </>
          ),
        })),
      ...messages
        .filter((m) => own(m.session_id))
        .map((m) => ({
          key: `m${m.id}`,
          at: m.created_at,
          what: (
            <>
              Wrote you a message: “<bdi>{m.message.slice(0, 200)}</bdi>”
            </>
          ),
        })),
    ]
      .filter((item) => item.what)
      .sort((a, b) => +new Date(a.at) - +new Date(b.at));

  const sectionsIn = (sid: string) => [
    ...new Set(
      events
        .filter((e) => e.session_id === sid && e.type === "section_view" && field(e, "section"))
        .map((e) => sectionName(field(e, "section"))),
    ),
  ];
  const loose = timeline((sid) => !sid || !known.has(sid));

  return (
    <AdminShell>
      <main className="adm-page">
        <header className="adm-head">
          <div>
            <h1>{visitor.label || visitor.company || "Unnamed visitor"}</h1>
            <p>
              {[visitor.label && visitor.company, place].filter(Boolean).join(" · ") ||
                "Location unknown"}
            </p>
          </div>
          <More label="More for this visitor">
            <DeleteVisitor id={id} />
          </More>
        </header>

        <div className="adm-grid" data-wide="">
          <Panel title="Summary">
            <dl className="adm-facts">
              <div>
                <dt>Label</dt>
                <dd>
                  <LabelEditor visitorId={id} initial={visitor.label} />
                </dd>
              </div>
              <div>
                <dt>Visits</dt>
                <dd>{visitor.visit_count}</dd>
              </div>
              <div>
                <dt>First seen</dt>
                <dd>{when(visitor.first_seen)}</dd>
              </div>
              <div>
                <dt>Last seen</dt>
                <dd>{when(visitor.last_seen)}</dd>
              </div>
            </dl>
          </Panel>
          <Panel
            title="Engagement"
            note={scored ? `Score ${scored.score}, last ${HOT_WINDOW_DAYS} days` : undefined}
          >
            {scored?.reasons.length ? (
              <ul className="adm-hot-why">
                {scored.reasons.map((reason) => (
                  <li key={reason}>
                    <span className="adm-pill">{reason}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nothing that counts towards the score in the last {HOT_WINDOW_DAYS} days.</Empty>
            )}
            {chats.length > 0 && (
              <p className="adm-gap">
                <Link className="adm-text-link" href={`/admin/chat?visitor=${visitorSlug(id)}`}>
                  Read {chats.length === 1 ? "the question and its answer" : `all ${chats.length} questions and answers`}
                </Link>
              </p>
            )}
          </Panel>
        </div>

        <Section
          title="Visits"
          intro={sessions.length === VISITS ? `The latest ${VISITS}, newest first.` : "Newest first."}
        >
          <ol className="adm-visits">
            {sessions.map((s) => {
              const steps = timeline((sid) => sid === s.id);
              const sections = sectionsIn(s.id);
              return (
                <li key={s.id} className="adm-panel">
                  <header>
                    <h3>{when(s.started_at)}</h3>
                    <span>{s.duration_ms ? `Stayed ${fmtDuration(s.duration_ms)}` : "Time unknown"}</span>
                  </header>
                  <p className="adm-lede">
                    {[
                      s.ref_code ? `Link: ${s.ref_code}` : (referrerHost(s.referrer) ?? "(direct)"),
                      s.landing_path && s.landing_path !== "/" ? `landed on ${s.landing_path}` : null,
                      [s.city, s.country].filter(Boolean).join(", "),
                      s.org ?? s.isp,
                      [s.device, s.browser, s.os].filter(Boolean).join(", "),
                      s.is_bot ? "bot" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {sections.length > 0 && <p className="adm-lede">Looked at {sections.join(", ")}.</p>}
                  {steps.length > 0 && <Steps steps={steps} />}
                  {!steps.length && !sections.length && <Empty>Nothing else recorded.</Empty>}
                </li>
              );
            })}
            {loose.length > 0 && (
              <li className="adm-panel">
                <header>
                  <h3>Not tied to a visit above</h3>
                </header>
                <Steps steps={loose} />
              </li>
            )}
          </ol>
        </Section>
      </main>
    </AdminShell>
  );
}

function Steps({ steps }: { steps: { key: string; at: Date; what: ReactNode }[] }) {
  return (
    <ol className="adm-steps-list">
      {steps.map((step) => (
        <li key={step.key}>
          <time className="num">{when(step.at)}</time>
          <span>{step.what}</span>
        </li>
      ))}
    </ol>
  );
}
