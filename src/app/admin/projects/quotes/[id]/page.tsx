// /admin/projects/quotes/<number> — one devis: its wording in both languages, its
// lines and prices, and the PDF.

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { findQuote } from "@/lib/quote-data";
import { quoteSlug } from "@/lib/slugs";
import AdminShell from "../../../shell";
import { barData, TopBar } from "../../bar";
import { ready } from "../../ready";
import { QuoteEditor } from "./editor";
import { Hall } from "../../theme";

export const dynamic = "force-dynamic";

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { db, notice } = await ready();
  if (!db) return notice;
  const ref = (await params).id;
  const [quote, bar] = await Promise.all([findQuote(db, ref), barData(db)]);
  if (!quote) notFound();
  if (ref !== quoteSlug(quote.number)) redirect(`/admin/projects/quotes/${quoteSlug(quote.number)}`);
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
          <QuoteEditor initial={quote} projectSlug={bar.all.find((p) => p.id === quote.project_id)?.slug ?? null} />
        </main>
      </Hall>
    </AdminShell>
  );
}
