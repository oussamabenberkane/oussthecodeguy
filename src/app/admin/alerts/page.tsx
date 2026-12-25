// /admin/alerts — the feed of things worth knowing (application link opened,
// watched company visited, highly engaged visitor) and how you hear about them.

import { visitorSlug } from "@/lib/slugs";
import Link from "next/link";
import { redirect } from "next/navigation";
import { emailConfigured, getAlertSettings, type AlertKind } from "@/lib/alerts";
import { gmailAddress } from "@/lib/gmail";
import { isCmsAdmin } from "@/lib/cms-auth";
import { database } from "@/lib/database";
import { notOwner } from "@/lib/owner";
import { CHAT_MONTHS, IP_DAYS, autoDeleteOn, dueForDeletion } from "@/lib/retention";
import AdminShell from "../shell";
import { Empty, Notice, Panel, Section, fmtWhen } from "../ui";
import { AlertSettings, AutoDelete, MarkAllRead, TestEmail } from "./controls";

export const dynamic = "force-dynamic";

interface AlertRow {
  id: number;
  kind: AlertKind;
  visitor_id: string | null;
  title: string;
  body: string | null;
  created_at: Date;
  read_at: Date | null;
  emailed_at: Date | null;
}

const KIND: Record<AlertKind, { label: string; href: string }> = {
  campaign: { label: "Application link", href: "/admin/outreach" },
  watchlist: { label: "Watched company", href: "/admin/outreach#watchlist" },
  hot: { label: "Engaged visitor", href: "/admin/outreach#visitors" },
  message: { label: "Messages", href: "/admin/messages" },
  work: { label: "Projects", href: "/admin/projects" },
};

export default async function AlertsPage() {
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

  let alerts: AlertRow[];
  try {
    alerts = await db<AlertRow[]>`
      select id::int as id, kind, visitor_id, title, body, created_at, read_at, emailed_at
      from alerts where ${notOwner(db, "alerts.visitor_id")} order by created_at desc limit 60`;
  } catch {
    return (
      <Notice title="Alerts need a database update">
        <p>The alerts tables don&apos;t exist yet. Run this once, then reload:</p>
        <ul>
          <li>
            <code>node --env-file=.env.local scripts/apply-admin-migration.mjs</code>
          </li>
        </ul>
      </Notice>
    );
  }

  const [settings, autoDelete, due] = await Promise.all([
    getAlertSettings(),
    autoDeleteOn(),
    dueForDeletion().catch(() => ({ visits: 0, chats: 0 })),
  ]);
  const emailReady = emailConfigured();
  const unread = alerts.filter((a) => !a.read_at).length;

  return (
    <AdminShell active="alerts">
      <main className="adm-page">
        <header className="adm-head">
          <div>
            <h1>Alerts</h1>
            <p>
              Know the moment a recruiter opens your link, a company you watch visits, or someone
              engaged downloads your CV.
            </p>
          </div>
          <MarkAllRead disabled={unread === 0} />
        </header>

        <Section title="Feed" intro={unread ? `${unread} unread.` : "You're all caught up."}>
          <Panel title="Latest alerts" note={`${alerts.length} shown`}>
            {alerts.length === 0 ? (
              <Empty>
                No alerts yet. Create an application link or watch a company in{" "}
                <Link href="/admin/outreach">Outreach</Link> and the first visit will show up here.
              </Empty>
            ) : (
              <ul className="adm-feed">
                {alerts.map((a) => (
                  <li key={a.id} data-unread={!a.read_at} data-kind={a.kind}>
                    <i aria-hidden="true" />
                    <div>
                      <p className="adm-feed-title">
                        {a.title}
                        {!a.read_at && <span className="adm-sr"> (unread)</span>}
                      </p>
                      {a.body && <p className="adm-feed-body">{a.body}</p>}
                      <p className="adm-feed-meta">
                        {a.visitor_id && (
                          <>
                            <Link href={`/admin/visitors/${visitorSlug(a.visitor_id)}`}>See this visitor</Link>
                            {" · "}
                          </>
                        )}
                        <Link href={KIND[a.kind].href}>{KIND[a.kind].label}</Link>
                        {a.emailed_at && " · Emailed"}
                      </p>
                    </div>
                    <time className="num">{fmtWhen(new Date(a.created_at).toISOString())}</time>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </Section>

        <Section title="What alerts you" intro="Turn off the ones you don't want.">
          <div className="adm-grid" data-wide="">
            <Panel title="Alert types">
              <AlertSettings initial={settings} emailReady={emailReady} />
            </Panel>
            <Panel title="Email" note={emailReady ? "Connected" : "Not connected"}>
              {emailReady ? (
                <>
                  <p className="adm-lede">
                    Alerts are emailed to <code>{process.env.ALERT_EMAIL_TO || gmailAddress()}</code> through{" "}
                    {gmailAddress() ? "your Gmail" : "Resend"}.
                  </p>
                  <TestEmail />
                </>
              ) : (
                <>
                  <p className="adm-lede">
                    Alerts still appear in the feed. To get them by email, and to answer messages from
                    the admin, add these to the server environment and redeploy:
                  </p>
                  <ul className="adm-steps">
                    <li>
                      <code>GMAIL_USER</code> your Gmail address
                    </li>
                    <li>
                      <code>GMAIL_APP_PASSWORD</code> an app password from{" "}
                      <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">
                        your Google account
                      </a>
                    </li>
                  </ul>
                </>
              )}
            </Panel>
          </div>
        </Section>

        <Section
          title="Stored data"
          intro="The site's privacy page says whether automatic deletion is on, and updates with this switch."
        >
          <Panel title="Automatic deletion" note={autoDelete ? "On" : "Off"}>
            <AutoDelete
              initial={autoDelete}
              rules={`IP addresses and browser details are cleared from visits after ${IP_DAYS} days, and Ask Ouss questions are deleted after ${CHAT_MONTHS} months.`}
              due={`Turning this on clears the IP address from ${due.visits} ${due.visits === 1 ? "visit" : "visits"} and deletes ${due.chats} ${due.chats === 1 ? "question" : "questions"} now.`}
            />
          </Panel>
        </Section>
      </main>
    </AdminShell>
  );
}
