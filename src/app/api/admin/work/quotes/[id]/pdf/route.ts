// GET /api/admin/work/quotes/[id]/pdf?lang=fr|en&download=1   the quote as a PDF. Admin-cookie gated.

import type { NextRequest } from "next/server";
import { guard } from "@/lib/admin-api";
import { isQuoteLang, LABELS } from "@/lib/quote";
import { findQuote, quoteProfile } from "@/lib/quote-data";
import { quotePdf } from "@/lib/quote-pdf";
import { asUuid } from "@/lib/request";

export const runtime = "nodejs";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard();
  if (g.res) return g.res;
  const id = asUuid((await params).id);
  const quote = id && (await findQuote(g.db, id));
  if (!quote) return Response.json({ error: "Unknown devis." }, { status: 404 });
  const asked = req.nextUrl.searchParams.get("lang");
  const lang = isQuoteLang(asked) ? asked : quote.lang;
  const pdf = await quotePdf(quote, await quoteProfile(g.db), lang);
  const how = req.nextUrl.searchParams.has("download") ? "attachment" : "inline";
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${how}; filename="${LABELS[lang].quote}-${quote.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
