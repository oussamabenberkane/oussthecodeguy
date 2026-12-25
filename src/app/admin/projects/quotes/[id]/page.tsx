// /admin/projects/quotes/[id] — one devis: its wording in both languages, its
// lines and prices, and the PDF.

import Link from "next/link";
import { notFound } from "next/navigation";
import { findQuote } from "@/lib/quote-data";
import { asUuid } from "@/lib/request";
import AdminShell from "../../../shell";
import { barData, TopBar } from "../../bar";
import { ready } from "../../ready";
import { QuoteEditor } from "./editor";
import { Hall } from "../../theme";

export const dynamic = "force-dynamic";

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { db, notice } = await ready();
  if (!db) return notice;
  const id = asUuid((await params).id);
  const [quote, bar] = await Promise.all([id ? findQuote(db, id) : null, barData(db)]);
  if (!quote) notFound();
  return (
    <AdminShell active="projects">
      <Hall>
        <main className="adm-page wk-page wk-one">
          <TopBar data={bar} current="quotes" />
          <div className="wk-toolbar">
            <div className="wk-title">
              <h1>Devis {quote.number}</h1>
              <Link className="adm-text-link" href="/admin/projects/quotes">
                All devis
              </Link>
            </div>
          </div>
          <QuoteEditor initial={quote} />
        </main>
      </Hall>
    </AdminShell>
  );
}
