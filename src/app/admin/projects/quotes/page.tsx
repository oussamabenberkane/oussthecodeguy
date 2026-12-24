// /admin/projects/quotes — every devis, a new one from a brief or a project, and
// the sender details they all carry.

import Link from "next/link";
import { formatMoney, QUOTE_STATUSES, totals } from "@/lib/quote";
import { listQuotes, quoteProfile } from "@/lib/quote-data";
import { asUuid } from "@/lib/request";
import { dayLabel } from "@/lib/work";
import { projectSummaries, today } from "@/lib/work-data";
import { Pending } from "../../pending";
import AdminShell from "../../shell";
import { Empty, Panel, Section } from "../../ui";
import { ready, Tabs } from "../ready";
import { NewQuote, ProfileForm } from "./controls";
import { Hall } from "../theme";

export const dynamic = "force-dynamic";

export default async function QuotesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { db, notice } = await ready();
  if (!db) return notice;
  const wanted = asUuid((await searchParams).project);
  const [quotes, profile, all] = await Promise.all([listQuotes(db), quoteProfile(db), projectSummaries(db)]);
  const day = today();
  const projects = all
    .filter((p) => p.status !== "done" || p.id === wanted)
    .map(({ id, name, client }) => ({ id, name, client }));
  const waiting = quotes.filter((q) => q.status === "sent").length;

  return (
    <AdminShell active="projects">
      <Hall>
        <main className="adm-page">
          <header className="adm-head">
            <div>
              <h1>Devis</h1>
              <p>
                {waiting
                  ? `${waiting} sent and waiting for an answer.`
                  : "Quotes in French or English, from a client’s brief or a project’s tasks."}
              </p>
            </div>
            <Tabs active="quotes" />
          </header>

          <Panel title="New devis">
            <NewQuote
              projects={projects}
              project={projects.some((p) => p.id === wanted) ? wanted : null}
              rate={profile.rate}
              currency={profile.currency}
            />
          </Panel>

          <Section title="All devis">
            {quotes.length === 0 ? (
              <Empty>None yet. The first one you create appears here.</Empty>
            ) : (
              <Panel title={`${quotes.length} in all`}>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Number</th>
                        <th>Client</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th>Issued</th>
                        <th>Valid until</th>
                      </tr>
                    </thead>
                    <tbody>
                      {quotes.map((q) => {
                        const expired = q.status === "sent" && !!q.valid_until && q.valid_until < day;
                        return (
                          <tr key={q.id}>
                            <td>
                              <Link className="adm-text-link" href={`/admin/projects/quotes/${q.id}`}>
                                {q.number}
                                <Pending />
                              </Link>
                            </td>
                            <td className="ellip">{q.client_name}</td>
                            <td className="num">{formatMoney(totals(q).gross, q.currency, "en")}</td>
                            <td>
                              <span className="adm-pill" data-warn={expired ? "" : undefined}>
                                {expired ? "Expired" : QUOTE_STATUSES[q.status]}
                              </span>
                            </td>
                            <td>{dayLabel(q.issued_on, day)}</td>
                            <td>{q.valid_until ? dayLabel(q.valid_until, day) : "No limit"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Panel>
            )}
          </Section>

          <Section title="Your details" intro="Printed on every devis, and what each new one starts from.">
            <Panel title="Sender and defaults">
              <ProfileForm initial={profile} />
            </Panel>
          </Section>
        </main>
      </Hall>
    </AdminShell>
  );
}
