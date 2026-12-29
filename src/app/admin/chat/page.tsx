// /admin/chat — every Ask Ouss question: searchable, tied to the visitor who
// asked it, with the topics people keep raising and replies you can flag.

import { visitorRange, visitorSlug } from "@/lib/slugs";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isCmsAdmin } from "@/lib/cms-auth";
import { database } from "@/lib/database";
import { notOwner } from "@/lib/owner";
import AdminShell from "../shell";
import { Empty, Notice, Panel, Section, fmtWhen } from "../ui";
import { Markdown } from "@/components/markdown";
import { chatMedia } from "@/lib/chat-media";
import { builtinContent, siteContent } from "@/lib/site-content";
import type { NoteKind } from "@/lib/chat-notes";
import { JOB_PREFIX } from "@/lib/chat-stream";
import { FlagControl, NoteControl, type Learned } from "./controls";

export const dynamic = "force-dynamic";

const PAGE = 20;
const FILTERS = [
  { id: "all", label: "All" },
  { id: "failed", label: "Failed replies" },
  { id: "unhelpful", label: "Didn't help" },
  { id: "flagged", label: "Marked wrong" },
] as const;

// Words that say nothing about a topic (English + French, the languages visitors write in).
const STOP = new Set(
  (
    "the and for you your are with what was how can does have has this that from about tell me " +
    "his her him their they them who which where when why would could should will its it's " +
    "oussama ouss est une des les que qui pour dans sur pas vous votre avec son ses aux par " +
    "quel quelle quels comment peux peut sont fait tu il elle nous ils elles mais plus tout " +
    "any all not but also out use used been being into than then there these those some more " +
    "good very much many get got give know like want need work does did"
  ).split(" "),
);

interface ChatRow {
  id: number;
  question: string;
  reply: string | null;
  status: string | null;
  created_at: Date;
  visitor_id: string | null;
  label: string | null;
  company: string | null;
  visit_count: number | null;
  last_country: string | null;
  last_city: string | null;
  flagged: boolean;
  flag_note: string | null;
  helpful: boolean | null;
  mine: boolean;
  note_id: number | null;
  note: string | null;
  words: string[] | null;
  kind: NoteKind | null;
}

function topics(questions: string[]) {
  const counts = new Map<string, number>();
  for (const q of questions) {
    const seen = new Set<string>();
    for (const w of q.toLowerCase().match(/[\p{L}][\p{L}\d+#.-]{2,}/gu) ?? []) {
      const word = w.replace(/[.-]+$/, "");
      if (word.length < 3 || STOP.has(word) || seen.has(word)) continue;
      seen.add(word);
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([, n]) => n >= 2)
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
}

export default async function ChatPage({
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
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = one(sp.q).trim().slice(0, 80);
  const filter = FILTERS.some((f) => f.id === one(sp.filter)) ? one(sp.filter) : "all";
  const asked = visitorRange(one(sp.visitor));
  const visitor = asked ? visitorSlug(asked[0]) : "";
  const page = Math.max(1, Math.floor(Number(one(sp.page))) || 1);

  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  // His own: saved as such, or asked earlier from a browser since marked as his.
  const mine = db`(c.owner or not ${notOwner(db, "c.visitor_id")})`;
  const conds = [db`true`];
  if (q) conds.push(db`(c.question ilike ${like} or c.reply ilike ${like})`);
  if (filter === "failed") conds.push(db`c.status = 'error'`);
  if (filter === "unhelpful") conds.push(db`r.helpful = false`);
  if (filter === "flagged") conds.push(db`f.chat_id is not null`);
  if (asked) conds.push(db`c.visitor_id between ${asked[0]}::uuid and ${asked[1]}::uuid`);
  const where = conds.reduce((a, b) => db`${a} and ${b}`);

  let rows: ChatRow[];
  let stats: { total: number; failed: number; flagged: number; askers: number; helped: number; rated: number }[];
  let recent: { question: string }[];
  let orphans: Learned[];
  try {
    [rows, stats, recent, orphans] = await Promise.all([
      db<ChatRow[]>`
        select c.id::float8 as id, c.question, c.reply, c.status, c.created_at, c.visitor_id,
               v.label, v.company, v.visit_count::int as visit_count, v.last_country, v.last_city,
               (f.chat_id is not null) as flagged, f.note as flag_note, r.helpful, ${mine} as mine,
               n.id::float8 as note_id, n.note, n.words, n.kind
        from chat_logs c
        left join visitors v on v.id = c.visitor_id
        left join chat_flags f on f.chat_id = c.id
        left join chat_notes n on n.chat_id = c.id
        left join chat_ratings r on r.chat_id = c.id
        where ${where}
        order by c.created_at desc limit ${PAGE + 1} offset ${(page - 1) * PAGE}`,
      db<typeof stats>`
        select (count(*) filter (where not ${mine}))::int as total,
               (count(*) filter (where c.status = 'error' and not ${mine}))::int as failed,
               (count(*) filter (where f.chat_id is not null))::int as flagged,
               (count(*) filter (where r.helpful and not ${mine}))::int as helped,
               (count(*) filter (where r.helpful is not null and not ${mine}))::int as rated,
               (count(distinct c.visitor_id) filter (where not ${mine}))::int as askers
        from chat_logs c left join chat_flags f on f.chat_id = c.id left join chat_ratings r on r.chat_id = c.id`,
      db<{ question: string }[]>`
        select question from chat_logs where created_at >= now() - interval '90 days' and status is distinct from 'error'
          and not starts_with(question, ${JOB_PREFIX}) and not owner and ${notOwner(db, "chat_logs.visitor_id")}
        order by created_at desc limit 400`,
      // Notes whose chat was deleted since: still used, so they must stay within reach.
      filter === "flagged" && page === 1
        ? db<Learned[]>`select id::float8 as id, note, words, kind from chat_notes where chat_id is null order by id desc`
        : [],
    ]);
  } catch {
    return (
      <Notice title="Ask Ouss needs a database update">
        <p>A table for flags, notes or ratings doesn&apos;t exist yet. Run this once, then reload:</p>
        <ul>
          <li>
            <code>node --env-file=.env.local scripts/apply-admin-migration.mjs</code>
          </li>
        </ul>
      </Notice>
    );
  }

  // Stills are enough here: no clip plays in the list.
  const media = chatMedia(await siteContent().catch(() => builtinContent));
  for (const m of Object.values(media)) m.video = undefined;

  const hasNext = rows.length > PAGE;
  rows = rows.slice(0, PAGE);
  const s = stats[0] ?? { total: 0, failed: 0, flagged: 0, askers: 0, helped: 0, rated: 0 };
  const topicList = topics(recent.map((r) => r.question));

  const href = (over: Record<string, string | number>) => {
    const p = new URLSearchParams();
    const next = { q, filter, visitor, page, ...over };
    for (const [k, v] of Object.entries(next)) {
      if (v && !(k === "filter" && v === "all") && !(k === "page" && v === 1)) p.set(k, String(v));
    }
    const qs = p.toString();
    return `/admin/chat${qs ? `?${qs}` : ""}`;
  };
  const filtering = Boolean(q || visitor || filter !== "all");

  return (
    <AdminShell active="chat">
      <main className="adm-page">
        <header className="adm-head">
          <div>
            <h1>Ask Ouss</h1>
            <p>
              What visitors asked the assistant, who asked, and which answers need fixing.
            </p>
          </div>
        </header>

        <div className="adm-overview adm-chat-figures" style={{ alignItems: "start" }}>
          <Panel title="What people ask about" note="Last 90 days, words asked twice or more">
            {topicList.length === 0 ? (
              <Empty>
                Not enough questions yet to see a pattern. Topics appear once the same word shows up
                in two or more questions.
              </Empty>
            ) : (
              <ul className="adm-topics">
                {topicList.map((t) => (
                  <li key={t.label}>
                    <Link href={href({ q: t.label, page: 1, visitor: "" })}>
                      {t.label}
                      <b className="num">{t.count}</b>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Key figures" note="All time. Your own questions only count as marked wrong">
            <dl className="adm-figures">
              <div>
                <dt>Questions</dt>
                <dd>{s.total}</dd>
              </div>
              <div>
                <dt>
                  People who asked
                  <small>distinct devices</small>
                </dt>
                <dd>{s.askers}</dd>
              </div>
              <div>
                <dt>Failed replies</dt>
                <dd>{s.failed}</dd>
              </div>
              <div>
                <dt>
                  Found helpful
                  <small>of the answers visitors rated</small>
                </dt>
                <dd>
                  {s.helped}/{s.rated}
                </dd>
              </div>
              <div>
                <dt>Marked wrong</dt>
                <dd>{s.flagged}</dd>
              </div>
            </dl>
          </Panel>
        </div>

        <Section title="Questions" intro="Open one to read the reply and see who asked.">
          <form className="adm-search" action="/admin/chat" role="search">
            <label>
              <span className="adm-sr">Search questions and replies</span>
              <input
                className="adm-input"
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Search questions and replies"
                maxLength={80}
              />
            </label>
            {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
            {visitor && <input type="hidden" name="visitor" value={visitor} />}
            <button type="submit" className="adm-btn" data-primary="">
              Search
            </button>
            <nav className="adm-seg" aria-label="Filter">
              {FILTERS.map((f) => (
                <Link
                  key={f.id}
                  href={href({ filter: f.id, page: 1 })}
                  aria-current={filter === f.id ? "true" : undefined}
                >
                  {f.label}
                </Link>
              ))}
            </nav>
          </form>

          {visitor && (
            <p className="adm-chip-row">
              <span className="adm-pill">Showing one visitor</span>
              <Link href={href({ visitor: "", page: 1 })}>Show everyone</Link>
            </p>
          )}

          <Panel
            title={filtering ? "Matching questions" : "Latest questions"}
            note={`Page ${page}`}
          >
            {rows.length === 0 ? (
              <Empty>
                {filtering ? (
                  <>
                    Nothing matches. <Link href="/admin/chat">Clear the search and filters</Link>.
                  </>
                ) : (
                  "No questions yet. They appear here as visitors use the chat."
                )}
              </Empty>
            ) : (
              <div className="adm-chat">
                {rows.map((c) => {
                  const who = c.mine
                    ? "You"
                    : c.label || c.company || (c.visitor_id ? "Unnamed visitor" : "Unknown visitor");
                  const where = [c.last_city, c.last_country].filter(Boolean).join(", ");
                  return (
                    <details key={c.id}>
                      <summary>
                        <time>{fmtWhen(new Date(c.created_at).toISOString())}</time>
                        <span>
                          {c.question}
                          {c.mine && (
                            <>
                              {" "}
                              <span className="adm-pill">you</span>
                            </>
                          )}
                          {c.status === "error" && (
                            <>
                              {" "}
                              <span className="adm-pill" data-warn="">
                                reply failed
                              </span>
                            </>
                          )}
                          {c.helpful !== null && (
                            <>
                              {" "}
                              <span className="adm-pill" data-warn={c.helpful ? undefined : ""}>
                                {c.helpful ? "helped" : "didn't help"}
                              </span>
                            </>
                          )}
                          {c.flagged && (
                            <>
                              {" "}
                              <span className="adm-pill" data-warn="">
                                marked wrong
                              </span>
                            </>
                          )}
                        </span>
                      </summary>
                      <div className="reply">
                        {c.reply ? <Markdown text={c.reply} media={media} /> : "No reply was recorded."}
                      </div>
                      <div className="adm-chat-meta">
                        <p>
                          <strong>{who}</strong>
                          {!c.mine && where && ` · ${where}`}
                          {!c.mine && (c.visit_count ?? 0) > 1 && ` · ${c.visit_count} visits`}
                          {!c.mine && c.visitor_id && (
                            <>
                              {" · "}
                              <Link href={href({ visitor: visitorSlug(c.visitor_id), page: 1 })}>
                                All their questions
                              </Link>
                              {" · "}
                              <Link href={`/admin/visitors/${visitorSlug(c.visitor_id)}`}>Everything they did</Link>
                            </>
                          )}
                        </p>
                        <div>
                          <FlagControl chatId={c.id} flagged={c.flagged} note={c.flag_note} />
                          {c.note_id !== null && (
                            <NoteControl
                              learned={{ id: c.note_id, note: c.note ?? "", words: c.words ?? [], kind: c.kind ?? "answer" }}
                            />
                          )}
                        </div>
                      </div>
                    </details>
                  );
                })}
              </div>
            )}
            {(page > 1 || hasNext) && (
              <nav className="adm-pager" aria-label="Pages">
                {page > 1 ? (
                  <Link className="adm-btn" href={href({ page: page - 1 })}>
                    Newer
                  </Link>
                ) : (
                  <span />
                )}
                {hasNext && (
                  <Link className="adm-btn" href={href({ page: page + 1 })}>
                    Older
                  </Link>
                )}
              </nav>
            )}
          </Panel>

          {orphans.length > 0 && (
            <Panel title="Notes from deleted chats" note="Ask Ouss still uses these">
              {orphans.map((n) => (
                <NoteControl key={n.id} learned={n} removable />
              ))}
            </Panel>
          )}
        </Section>
      </main>
    </AdminShell>
  );
}
