// /admin — what needs you today: project deadlines, unanswered messages, new
// alerts, applications to follow up and answers to check. Signed-out visitors get the detour page.

import { visitorSlug } from "@/lib/slugs";
import Link from "next/link";
import type { ReactNode } from "react";
import { figures } from "@/lib/admin-data";
import { isCmsAdmin } from "@/lib/cms-auth";
import { database } from "@/lib/database";
import { notOwner } from "@/lib/owner";
import { addDays, dueLabel } from "@/lib/work";
import { dueItems } from "@/lib/work-data";
import AdminShell from "./shell";
import { Compare, Notice, Panel, Section, dayKey, fmtDuration, fmtWhen } from "./ui";

export const dynamic = "force-dynamic";

const SHOWN = 5;
const FAILED_DAYS = 14; // older failed answers stay in Ask Ouss, but stop nagging

interface Item {
  id: string;
  title: string;
  body: string | null;
  href: string;
  when: string | null;
}

/** "2026-12-22" → "22 Dec". */
const fmtDay = (day: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day));

type Db = NonNullable<ReturnType<typeof database>>;

async function loadAttention(db: Db) {
  const today = dayKey(new Date());
  const [due, messages, alerts, followUps, answers] = await Promise.all([
    dueItems(db, addDays(today, 1)),
    db<{ id: string; message: string; reply_to: string | null; created_at: Date; total: number }[]>`
      select id::text as id, message, reply_to, created_at, count(*) over ()::int as total
      from contact_messages where done_at is null order by created_at desc limit ${SHOWN}`,
    db<{ id: string; title: string; body: string | null; visitor_id: string | null; created_at: Date; total: number }[]>`
      select id::text as id, title, body, visitor_id, created_at, count(*) over ()::int as total
      from alerts where read_at is null and kind not in ('message', 'work') and ${notOwner(db, "alerts.visitor_id")}
      order by created_at desc limit ${SHOWN}`,
    db<{ id: string; company: string; role: string | null; due: string; total: number }[]>`
      select id::text as id, company, role, follow_up_on::text as due, count(*) over ()::int as total
      from campaigns where follow_up_on <= ${today}::date and status not in ('closed', 'offer')
      order by follow_up_on limit ${SHOWN}`,
    db<{ id: string; question: string; status: string | null; note: string | null; created_at: Date; total: number }[]>`
      select c.id::text as id, c.question, c.status, f.note, c.created_at, count(*) over ()::int as total
      from chat_logs c left join chat_flags f on f.chat_id = c.id
      where (f.chat_id is not null
          or (c.status = 'error' and c.created_at >= now() - make_interval(days => ${FAILED_DAYS})))
        and not c.owner and ${notOwner(db, "c.visitor_id")}
      order by c.created_at desc limit ${SHOWN}`,
  ]);
  const at = (d: Date) => fmtWhen(new Date(d).toISOString());
  const group = (rows: { total: number }[], items: Item[]) => ({ total: rows[0]?.total ?? 0, items });
  return {
    due: {
      total: due.length,
      items: due.slice(0, SHOWN).map((d) => ({
        id: d.id,
        title: d.what === "quote" ? `Devis ${d.title}` : d.title,
        body: d.project,
        href: d.href,
        when: d.what === "quote" ? `Expires ${d.due === today ? "today" : "tomorrow"}` : dueLabel(d.due, today),
      })),
    },
    messages: group(messages, messages.map((m) => ({
      id: m.id,
      title: m.reply_to ? `Message from ${m.reply_to}` : "Message without a reply address",
      body: m.message.slice(0, 220),
      href: "/admin/messages",
      when: at(m.created_at),
    }))),
    alerts: group(alerts, alerts.map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      href: a.visitor_id ? `/admin/visitors/${visitorSlug(a.visitor_id)}` : "/admin/alerts",
      when: at(a.created_at),
    }))),
    followUps: group(followUps, followUps.map((f) => ({
      id: f.id,
      title: `Follow up with ${f.company}`,
      body: f.role,
      href: "/admin/outreach",
      when: f.due === today ? "Due today" : `Due ${fmtDay(f.due)}`,
    }))),
    answers: group(answers, answers.map((c) => ({
      id: c.id,
      title: c.question,
      body: c.note ?? (c.status === "error" ? "The visitor got no answer." : "You marked this answer as wrong."),
      href: `/admin/chat?filter=${c.status === "error" ? "failed" : "flagged"}`,
      when: at(c.created_at),
    }))),
  };
}

function Feed({ title, items, total, all }: { title: string; items: Item[]; total: number; all: string }) {
  if (!total) return null;
  return (
    <Panel
      title={title}
      note={total > items.length ? <Link href={all}>See all {total}</Link> : `${total}`}
    >
      <ul className="adm-feed">
        {items.map((item) => (
          <li key={item.id} data-unread="true">
            <i aria-hidden="true" />
            <div>
              <p className="adm-feed-title">
                <Link href={item.href}>{item.title}</Link>
              </p>
              {item.body && <p className="adm-feed-body">{item.body}</p>}
            </div>
            <time className="num">{item.when}</time>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default async function AdminHome() {
  if (!(await isCmsAdmin())) {
    return (
      <main className="adm-center">
        <section className="adm-detour">
          <span aria-hidden="true">ಠ_ಠ</span>
          <h1>What the hell are you doing here?</h1>
          <p>You typed <code>/admin</code> and thought you were pretty smart, huh?</p>
          {/* A full load: the public site has its own root layout. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">Let’s pretend this never happened ↩</a>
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

  let attention, week;
  try {
    [attention, week] = await Promise.all([loadAttention(db), figures(db, 7)]);
  } catch (err) {
    // 42P01 / 42703: a table or column from the latest migration is missing.
    if (!["42P01", "42703"].includes((err as { code?: string }).code ?? "")) throw err;
    return (
      <Notice title="The admin needs a database update">
        <p>Run this once, then reload:</p>
        <ul>
          <li>
            <code>node --env-file=.env.local scripts/apply-admin-migration.mjs</code>
          </li>
        </ul>
      </Notice>
    );
  }

  const { due, messages, alerts, followUps, answers } = attention;
  const open = due.total + messages.total + alerts.total + followUps.total + answers.total;
  const { now, before } = week;

  return (
    <AdminShell active="home">
      <main className="adm-page">
        <header className="adm-head">
          <div>
            <h1>Home</h1>
            <p>
              {open === 0
                ? "Nothing needs you right now."
                : `${open} ${open === 1 ? "thing needs" : "things need"} your attention.`}
            </p>
          </div>
        </header>

        {open > 0 && (
          <div className="adm-stack">
            <Feed title="Due on your projects" all="/admin/projects" {...due} />
            <Feed title="Messages to answer" all="/admin/messages" {...messages} />
            <Feed title="Applications to follow up" all="/admin/outreach" {...followUps} />
            <Feed title="New alerts" all="/admin/alerts" {...alerts} />
            <Feed title="Answers to check" all="/admin/chat" {...answers} />
          </div>
        )}

        <Section title="This week">
          <Panel
            title="Last 7 days"
            note={<Link href="/admin/analytics?days=7">Open Analytics</Link>}
          >
            <dl className="adm-week">
              <Figure label="Visits">
                {now.visits} <Compare now={now.visits} before={before?.visits} />
              </Figure>
              <Figure label="Time on site">
                {fmtDuration(now.avgMs)}{" "}
                <Compare now={now.avgMs} before={before?.avgMs} format={fmtDuration} />
              </Figure>
              <Figure label="CV downloads">
                {now.cv} <Compare now={now.cv} before={before?.cv} />
              </Figure>
              <Figure label="Contact clicks">
                {now.contact} <Compare now={now.contact} before={before?.contact} />
              </Figure>
              <Figure label="Questions">
                {now.questions} <Compare now={now.questions} before={before?.questions} />
              </Figure>
            </dl>
          </Panel>
        </Section>
      </main>
    </AdminShell>
  );
}
