// /admin/projects/quotes — every devis, a new one from a brief or a project, and
// the sender details they all carry.

import Link from "next/link";
import { formatMoney, QUOTE_STATUSES, totals } from "@/lib/quote";
import { listQuotes, quoteProfile } from "@/lib/quote-data";
import { quoteSlug } from "@/lib/slugs";
import { dayLabel } from "@/lib/work";
import { today } from "@/lib/work-data";
import { Pending } from "../../pending";
import { Sheet, SheetHead } from "../../phone";
import AdminShell from "../../shell";
import { Empty } from "../../ui";
import { barData, TopBar } from "../bar";
import { ready } from "../ready";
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
  const asked = (await searchParams).project;
  const [quotes, profile, bar] = await Promise.all([listQuotes(db), quoteProfile(db), barData(db)]);
  const day = today();
  const wanted = bar.all.find((p) => p.slug === asked || p.id === asked)?.id ?? null;
  const projects = bar.all
    .filter((p) => p.status !== "done" || p.id === wanted)
    .map(({ id, name, client }) => ({ id, name, client }));
  const waiting = quotes.filter((q) => q.status === "sent").length;

  return (
    <AdminShell active="projects">
      <Hall>
        <main className="adm-page wk-page wk-one">
          <TopBar data={bar} current="quotes" />

          <div className="wk-toolbar">
            <div className="wk-title">
              <h1>Devis</h1>
              <p>
                {waiting
                  ? `${waiting} sent and waiting for an answer.`
                  : "Quotes in French or English, from a client’s brief or a project’s tasks."}
              </p>
            </div>
            <button type="button" className="adm-btn" popoverTarget="wk-sender">
              Your details
            </button>
          </div>
          <div id="wk-sender" popover="auto" className="adm-sheet wk-pop adm-panel" data-wide="">
            <SheetHead title="Sender and defaults" target="wk-sender" />
            <header>
              <h3>Sender and defaults</h3>
              <span>Printed on every devis</span>
            </header>
            <ProfileForm initial={profile} />
          </div>

          <div className="wk-board" data-two="">
            <section className="adm-panel wk-pane wk-main" aria-label="All devis">
              <header>
                <h3>All devis</h3>
                {quotes.length > 0 && <span>{quotes.length} in all</span>}
              </header>
              <div className="wk-scroll">
                {quotes.length === 0 ? (
                  <Empty>None yet. The first one you create appears here.</Empty>
                ) : (
                  <div className="adm-table-wrap">
                    <table className="adm-table wk-quote-table">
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
                                <Link className="adm-text-link" href={`/admin/projects/quotes/${quoteSlug(q.number)}`}>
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
                )}
              </div>
            </section>
            <Sheet title="New devis" start={!!wanted}>
              <section className="adm-panel wk-pane wk-side" aria-label="New devis">
                <header>
                  <h3>New devis</h3>
                </header>
                <div className="wk-scroll">
                  <NewQuote
                    projects={projects}
                    project={projects.some((p) => p.id === wanted) ? wanted : null}
                    rate={profile.rate}
                    currency={profile.currency}
                  />
                </div>
              </section>
            </Sheet>
          </div>
        </main>
      </Hall>
    </AdminShell>
  );
}
