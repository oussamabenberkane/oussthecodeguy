// /admin/messages — what people wrote through the contact popup, and the email
// composer for answering them or writing to anyone else.

import { visitorSlug } from "@/lib/slugs";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isCmsAdmin } from "@/lib/cms-auth";
import { database } from "@/lib/database";
import { gmailAddress } from "@/lib/gmail";
import { LANGS } from "@/lib/i18n";
import { RemoveButton } from "../outreach/controls";
import { More } from "../phone";
import AdminShell from "../shell";
import { Empty, Notice, Panel, Section, fmtWhen } from "../ui";
import { EmailButton } from "./composer";
import { DoneButton } from "./controls";

export const dynamic = "force-dynamic";

interface MessageRow {
  id: string;
  message: string;
  reply_to: string | null;
  lang: string | null;
  visitor_id: string | null;
  created_at: Date;
  done_at: Date | null;
}

const LANGUAGE: Record<string, string> = { en: "English", fr: "French", ar: "Arabic" };

export default async function MessagesPage() {
  if (!(await isCmsAdmin())) redirect("/admin");
  const db = database();
  const rows = db && (await db<MessageRow[]>`
    select m.id::text as id, m.message, m.reply_to, m.lang, v.id as visitor_id, m.created_at, m.done_at
    from contact_messages m left join visitors v on v.id = m.visitor_id
    order by m.done_at is not null, m.created_at desc limit 200`.catch(() => null));
  if (!rows) {
    return (
      <Notice title="Messages need a database update">
        <p>Check the database connection, then run this once and reload:</p>
        <ul>
          <li>
            <code>node --env-file=.env.local scripts/apply-admin-migration.mjs</code>
          </li>
        </ul>
      </Notice>
    );
  }

  const open = rows.filter((m) => !m.done_at);
  const done = rows.filter((m) => m.done_at);
  return (
    <AdminShell active="messages">
      <main className="adm-page">
        <header className="adm-head">
          <div>
            <h1>Messages</h1>
            <p>What people wrote to you from the site.</p>
          </div>
          <EmailButton label="Write an email" sender={gmailAddress()} />
        </header>
        <Panel title="To answer" note={`${open.length}`}>
          {open.length ? (
            <List rows={open} />
          ) : (
            <Empty>
              {done.length
                ? "Every message is dealt with."
                : "No messages yet. They arrive here from “Send a message” on the site."}
            </Empty>
          )}
        </Panel>
        {done.length > 0 && (
          <Section title="Done">
            <Panel title="Dealt with" note={`${done.length}`}>
              <List rows={done} />
            </Panel>
          </Section>
        )}
      </main>
    </AdminShell>
  );
}

function List({ rows }: { rows: MessageRow[] }) {
  return (
    <ul className="adm-messages">
      {rows.map((m) => (
        <li key={m.id}>
          <header>
            <strong dir="ltr">{m.reply_to ?? "No reply address"}</strong>
            <time className="num">{fmtWhen(new Date(m.created_at).toISOString())}</time>
          </header>
          <p dir="auto">{m.message}</p>
          <footer>
            {m.reply_to && (
              <EmailButton
                label={m.done_at ? "Write again" : "Reply"}
                primary={!m.done_at}
                sender={gmailAddress()}
                reply={{ id: m.id, to: m.reply_to, lang: LANGS.find((l) => l === m.lang) }}
              />
            )}
            <DoneButton id={m.id} done={!!m.done_at} />
            <More label="More for this message">
              <RemoveButton url={`/api/admin/messages?id=${m.id}`} what="message" />
            </More>
            <span>
              {m.lang && `Written on the ${LANGUAGE[m.lang] ?? m.lang} site`}
              {m.visitor_id && (
                <>
                  {" · "}
                  <Link className="adm-text-link" href={`/admin/visitors/${visitorSlug(m.visitor_id)}`}>
                    See this visitor
                  </Link>
                </>
              )}
            </span>
          </footer>
        </li>
      ))}
    </ul>
  );
}
